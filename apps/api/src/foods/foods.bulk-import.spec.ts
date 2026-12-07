import { parseBulkFoodRow, parseDecimal } from "./foods.bulk-import";
import { FoodsService } from "./foods.service";
import { FoodSourceNotFoundError } from "./foods.errors";
import type { PrismaService } from "../prisma/prisma.service";

const SOURCE_ID = "6f0c2c1e-6f5e-4f3e-9d58-0a1b2c3d4e5f";

const valid = {
  name: "Haşlanmış yumurta",
  category: "Süt Ürünleri ve Yumurta",
  calories: "155",
  protein: "12,6",
  carbs: "1,1",
  fat: "10,6",
};

describe("parseDecimal", () => {
  it("Türkçe ve İngilizce ondalık biçimlerini çözer", () => {
    expect(parseDecimal("12,5")).toBe(12.5);
    expect(parseDecimal("12.5")).toBe(12.5);
    expect(parseDecimal("1.234,5")).toBe(1234.5);
    expect(parseDecimal(" 7 ")).toBe(7);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal(undefined)).toBeNull();
    expect(Number.isNaN(parseDecimal("abc") as number)).toBe(true);
    expect(Number.isNaN(parseDecimal("-3") as number)).toBe(true);
  });
});

describe("parseBulkFoodRow", () => {
  it("geçerli satırı sayılara çevirir", () => {
    const result = parseBulkFoodRow(valid);
    expect(result).toMatchObject({ ok: true, value: { name: "Haşlanmış yumurta", calories: 155, protein: 12.6, fat: 10.6, fiber: null } });
  });

  it("zorunlu alan eksikse ve sayı değilse hata verir", () => {
    const result = parseBulkFoodRow({ ...valid, name: "", protein: "çok" });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors).toEqual(expect.arrayContaining(["Besin adı boş", 'Protein sayı değil ("çok")']));
  });

  it("100 g için imkânsız değerleri reddeder (kcal > 900, makro toplamı > 100 g)", () => {
    expect(parseBulkFoodRow({ ...valid, calories: "1200" }).ok).toBe(false);
    const sum = parseBulkFoodRow({ ...valid, protein: "50", carbs: "40", fat: "30" });
    expect(!sum.ok && sum.errors.join(" ")).toContain("100 g'ı aşıyor");
  });

  it("kalori ile makro uyumsuzluğunu uyarı olarak işaretler ama reddetmez", () => {
    const result = parseBulkFoodRow({ ...valid, calories: "400" });
    expect(result.ok && result.warnings[0]).toContain("uyumsuz");
  });
});

describe("FoodsService.bulkImport", () => {
  let prisma: any;
  let service: FoodsService;
  const base = { sourceId: SOURCE_ID, duplicateMode: "skip" as const, dryRun: true, markVerified: false };

  beforeEach(() => {
    prisma = {
      foodSource: { findUnique: jest.fn().mockResolvedValue({ id: SOURCE_ID }) },
      foodItem: {
        findMany: jest.fn().mockResolvedValue([{ id: "f-existing", name: "Elma" }]),
        create: jest.fn((args) => ({ op: "create", args })),
        update: jest.fn((args) => ({ op: "update", args })),
      },
      adminAuditLog: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    service = new FoodsService(prisma as PrismaService);
  });

  const rows = [
    valid,
    { ...valid, name: "Elma", calories: "52", protein: "0,3", carbs: "13,8", fat: "0,2" },
    { ...valid, name: "haşlanmış YUMURTA" },
    { ...valid, name: "Bozuk", calories: "x" },
  ];

  it("önizlemede hiçbir şey yazmaz; yeni, tekrar ve geçersiz satırları sayar", async () => {
    const result = await service.bulkImport("admin-1", { ...base, rows });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.adminAuditLog.create).not.toHaveBeenCalled();
    expect(result.summary).toEqual({ total: 4, created: 1, updated: 0, skipped: 2, invalid: 1 });
    expect(result.rows.map((r) => [r.line, r.status])).toEqual([[2, "NEW"], [3, "DUPLICATE"], [4, "DUPLICATE"], [5, "INVALID"]]);
  });

  it("içe aktarırken yalnızca yeni satırları oluşturur, doğrulanmamış işaretler ve denetim kaydı yazar", async () => {
    const result = await service.bulkImport("admin-1", { ...base, dryRun: false, rows });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.foodItem.create).toHaveBeenCalledTimes(1);
    const data = prisma.foodItem.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ name: "Haşlanmış yumurta", sourceId: SOURCE_ID, createdByUserId: "admin-1", isVerified: false });
    expect(prisma.adminAuditLog.create.mock.calls[0][0].data).toMatchObject({ action: "FOOD_BULK_IMPORT", rowCount: 1 });
    expect(result.dryRun).toBe(false);
  });

  it("update modunda mevcut besinin değerlerini günceller", async () => {
    const result = await service.bulkImport("admin-1", { ...base, dryRun: false, duplicateMode: "update", markVerified: true, rows });
    expect(result.summary.updated).toBe(1);
    expect(prisma.foodItem.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "f-existing" } }));
    expect(prisma.foodItem.create.mock.calls[0][0].data.isVerified).toBe(true);
  });

  it("kaynak yoksa FoodSourceNotFoundError fırlatır ve hiçbir şey yazmaz", async () => {
    prisma.foodSource.findUnique.mockResolvedValue(null);
    await expect(service.bulkImport("admin-1", { ...base, rows })).rejects.toBeInstanceOf(FoodSourceNotFoundError);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
