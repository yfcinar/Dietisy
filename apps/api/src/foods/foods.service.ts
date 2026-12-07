import { Injectable } from "@nestjs/common";
import { Prisma } from "@dietisy/db";
import type {
  FoodBulkImportInput,
  FoodBulkImportResult,
  FoodBulkRowResult,
  FoodCreateInput,
  FoodDetail,
  FoodSearchInput,
  FoodSourceOption,
  FoodSearchResult,
} from "@dietisy/shared";
import { PrismaService } from "../prisma/prisma.service";
import { FoodNotFoundError, FoodSourceNotFoundError } from "./foods.errors";
import { parseBulkFoodRow, type ParsedBulkFood } from "./foods.bulk-import";
import { toFoodDetail, toFoodSummary } from "./foods.mapper";

const USER_SUBMITTED_SOURCE_NAME = "Kullanıcı Girişi";
// word_similarity(query, name) — similarity()'den farklı olarak query'yi name'in tamamına
// değil en iyi eşleşen alt-diziye (kelimeye) göre kıyaslar; bu yüzden "Tavuk Göğsü (haşlanmış)"
// gibi çok kelimeli isimlere kısa aramalar da (örn. "tavuk") yüksek skor alır. Eşik 0.3,
// tek karakterlik yazım hatalarını (silme/ekleme/harf değişimi) genelde yakalar.
const TRIGRAM_SIMILARITY_THRESHOLD = 0.3;

@Injectable()
export class FoodsService {
  constructor(private readonly prisma: PrismaService) {}

  // pg_trgm ile typo-toleranslı arama: substring eşleşmesi (ILIKE) veya trigram benzerliği
  // eşiği üstündeki kayıtlar, benzerlik skoruna göre sıralanıp döner (bkz. migration
  // add_food_trigram_search — GIN index'ler ve pg_trgm extension'ı orada eklenir).
  async search(input: FoodSearchInput): Promise<FoodSearchResult> {
    const categoryFilter = input.category
      ? Prisma.sql`AND category ILIKE ${input.category}`
      : Prisma.empty;

    const sourceFilter =
      input.sourceIds && input.sourceIds.length > 0
        ? Prisma.sql`AND "sourceId" IN (${Prisma.join(input.sourceIds)})`
        : Prisma.empty;

    const rankedRows = await this.prisma.$queryRaw<{ id: string; total: bigint }[]>`
      SELECT id, count(*) OVER() AS total
      FROM "FoodItem"
      WHERE (
        name ILIKE ${"%" + input.query + "%"}
        OR "nameEn" ILIKE ${"%" + input.query + "%"}
        OR word_similarity(${input.query}, name) > ${TRIGRAM_SIMILARITY_THRESHOLD}
        OR word_similarity(${input.query}, coalesce("nameEn", '')) > ${TRIGRAM_SIMILARITY_THRESHOLD}
      )
      ${categoryFilter}
      ${sourceFilter}
      ORDER BY
        (lower(name) = lower(${input.query}) OR lower(coalesce("nameEn", '')) = lower(${input.query})) DESC,
        (name ILIKE ${input.query + "%"}) DESC,
        GREATEST(word_similarity(${input.query}, name), word_similarity(${input.query}, coalesce("nameEn", ''))) DESC,
        length(name) ASC,
        "isVerified" DESC,
        name ASC
      LIMIT ${input.limit}
      OFFSET ${input.offset}
    `;

    const total = rankedRows.length > 0 ? Number(rankedRows[0].total) : 0;
    if (rankedRows.length === 0) {
      return { items: [], total: 0 };
    }

    const ids = rankedRows.map((row) => row.id);
    const rows = await this.prisma.foodItem.findMany({
      where: { id: { in: ids } },
      include: { nutrientData: true, source: true },
    });
    const rowById = new Map(rows.map((row) => [row.id, row]));
    const orderedRows = ids.map((id) => rowById.get(id)).filter((row): row is NonNullable<typeof row> => row !== undefined);

    return {
      items: orderedRows
        .filter((row) => row.nutrientData !== null)
        .map((row) => toFoodSummary({ ...row, nutrientData: row.nutrientData! })),
      total,
    };
  }

  // Besin veritabanları ve her birindeki besin sayısı (diyetisyen seçimi ve arama filtresi için).
  async listSources(): Promise<FoodSourceOption[]> {
    const sources = await this.prisma.foodSource.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { foodItems: true } } },
    });
    return sources
      .map((s) => ({ id: s.id, name: s.name, citation: s.citation, foodCount: s._count.foodItems }))
      .filter((s) => s.foodCount > 0);
  }

  async getById(id: string): Promise<FoodDetail> {
    const foodItem = await this.prisma.foodItem.findUnique({
      where: { id },
      include: { nutrientData: true, source: true },
    });
    if (!foodItem || !foodItem.nutrientData) {
      throw new FoodNotFoundError();
    }
    return toFoodDetail({ ...foodItem, nutrientData: foodItem.nutrientData });
  }

  async create(input: FoodCreateInput, createdByUserId: string): Promise<FoodDetail> {
    const source = await this.getOrCreateUserSubmittedSource();
    const foodItem = await this.prisma.foodItem.create({
      data: {
        name: input.name,
        nameEn: input.nameEn,
        category: input.category,
        servingDescription: input.servingDescription,
        servingGramWeight: input.servingGramWeight,
        sourceId: source.id,
        createdByUserId,
        isVerified: false,
        nutrientData: {
          create: {
            calories: input.calories,
            protein: input.protein,
            carbs: input.carbs,
            fat: input.fat,
            fiber: input.fiber,
            sugar: input.sugar,
          },
        },
      },
      include: { nutrientData: true, source: true },
    });
    return toFoodDetail({ ...foodItem, nutrientData: foodItem.nutrientData! });
  }

  // Yönetici toplu ekleme. dryRun=true iken hiçbir şey yazılmaz (önizleme raporu). Aynı kaynakta aynı adda
  // (büyük/küçük harf farksız) besin "duplicateMode"a göre atlanır veya besin değerleri güncellenir.
  async bulkImport(adminUserId: string, input: FoodBulkImportInput): Promise<FoodBulkImportResult> {
    const source = await this.prisma.foodSource.findUnique({ where: { id: input.sourceId } });
    if (!source) {
      throw new FoodSourceNotFoundError();
    }

    const existing = await this.prisma.foodItem.findMany({ where: { sourceId: source.id }, select: { id: true, name: true } });
    const existingByName = new Map(existing.map((item) => [item.name.toLocaleLowerCase("tr-TR"), item.id]));

    const results: FoodBulkRowResult[] = [];
    const toCreate: ParsedBulkFood[] = [];
    const toUpdate: Array<{ id: string; food: ParsedBulkFood }> = [];
    const seenInFile = new Set<string>();

    input.rows.forEach((raw, index) => {
      const line = index + 2; // başlık satırı 1
      const parsed = parseBulkFoodRow(raw);
      const label = (raw.name ?? "").trim();
      if (!parsed.ok) {
        results.push({ line, name: label, status: "INVALID", messages: parsed.errors });
        return;
      }
      const key = parsed.value.name.toLocaleLowerCase("tr-TR");
      if (seenInFile.has(key)) {
        results.push({ line, name: label, status: "DUPLICATE", messages: ["Dosyada aynı besin daha önce geçti, atlanacak"] });
        return;
      }
      seenInFile.add(key);

      const existingId = existingByName.get(key);
      if (existingId && input.duplicateMode === "skip") {
        results.push({ line, name: label, status: "DUPLICATE", messages: ["Bu kaynakta zaten kayıtlı, atlanacak"] });
      } else if (existingId) {
        toUpdate.push({ id: existingId, food: parsed.value });
        results.push({ line, name: label, status: "UPDATE", messages: ["Mevcut besinin değerleri güncellenecek", ...parsed.warnings] });
      } else {
        toCreate.push(parsed.value);
        results.push({ line, name: label, status: "NEW", messages: parsed.warnings });
      }
    });

    if (!input.dryRun && (toCreate.length > 0 || toUpdate.length > 0)) {
      await this.prisma.$transaction([
        ...toCreate.map((food) =>
          this.prisma.foodItem.create({
            data: {
              name: food.name,
              nameEn: food.nameEn,
              category: food.category,
              servingDescription: food.servingDescription,
              servingGramWeight: food.servingGramWeight,
              sourceId: source.id,
              createdByUserId: adminUserId,
              isVerified: input.markVerified,
              nutrientData: {
                create: { calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiber, sugar: food.sugar },
              },
            },
          }),
        ),
        ...toUpdate.map(({ id, food }) =>
          this.prisma.foodItem.update({
            where: { id },
            data: {
              nameEn: food.nameEn ?? undefined,
              category: food.category,
              servingDescription: food.servingDescription ?? undefined,
              servingGramWeight: food.servingGramWeight ?? undefined,
              nutrientData: {
                upsert: {
                  create: { calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiber, sugar: food.sugar },
                  update: { calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiber, sugar: food.sugar },
                },
              },
            },
          }),
        ),
      ]);
      await this.prisma.adminAuditLog.create({
        data: {
          adminUserId,
          action: "FOOD_BULK_IMPORT",
          dataset: "foods",
          detail: { sourceId: source.id, duplicateMode: input.duplicateMode, markVerified: input.markVerified },
          rowCount: toCreate.length + toUpdate.length,
        },
      });
    }

    const count = (status: FoodBulkRowResult["status"]) => results.filter((r) => r.status === status).length;
    return {
      dryRun: input.dryRun,
      summary: { total: results.length, created: count("NEW"), updated: count("UPDATE"), skipped: count("DUPLICATE"), invalid: count("INVALID") },
      rows: results,
    };
  }

  async verify(id: string, approve: boolean): Promise<FoodDetail> {
    const existing = await this.prisma.foodItem.findUnique({ where: { id } });
    if (!existing) {
      throw new FoodNotFoundError();
    }

    const foodItem = await this.prisma.foodItem.update({
      where: { id },
      data: { isVerified: approve },
      include: { nutrientData: true, source: true },
    });
    if (!foodItem.nutrientData) {
      throw new FoodNotFoundError();
    }
    return toFoodDetail({ ...foodItem, nutrientData: foodItem.nutrientData });
  }

  async updateImage(id: string, imageUrl: string): Promise<FoodDetail> {
    const existing = await this.prisma.foodItem.findUnique({ where: { id } });
    if (!existing) {
      throw new FoodNotFoundError();
    }

    const foodItem = await this.prisma.foodItem.update({
      where: { id },
      data: { imageUrl },
      include: { nutrientData: true, source: true },
    });
    if (!foodItem.nutrientData) {
      throw new FoodNotFoundError();
    }
    return toFoodDetail({ ...foodItem, nutrientData: foodItem.nutrientData });
  }

  private async getOrCreateUserSubmittedSource() {
    const existing = await this.prisma.foodSource.findFirst({
      where: { name: USER_SUBMITTED_SOURCE_NAME },
    });
    if (existing) {
      return existing;
    }
    return this.prisma.foodSource.create({
      data: {
        name: USER_SUBMITTED_SOURCE_NAME,
        citation:
          "Diyetisyen veya admin tarafından platforma manuel olarak girilmiştir; resmi bir literatür kaynağı değildir.",
      },
    });
  }
}
