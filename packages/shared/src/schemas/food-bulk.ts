import { z } from "zod";

// Yönetici toplu besin ekleme: CSV'den gelen satırlar önce önizlenir (dryRun), sonra içe aktarılır.
// Değerler 100 g başına verilir. Tüm doğrulama sunucuda yapılır; istemci yalnızca ham metni gönderir.

export const FOOD_BULK_MAX_ROWS = 2000;

export const FoodBulkRawRowSchema = z.record(z.string(), z.string().max(500));
export type FoodBulkRawRow = z.infer<typeof FoodBulkRawRowSchema>;

export const FoodBulkImportInputSchema = z.object({
  sourceId: z.string().uuid(),
  rows: z.array(FoodBulkRawRowSchema).min(1, "En az bir satır gerekli").max(FOOD_BULK_MAX_ROWS),
  // Aynı kaynakta aynı adda besin varsa: atla veya besin değerlerini güncelle.
  duplicateMode: z.enum(["skip", "update"]).default("skip"),
  // true iken veritabanına hiçbir şey yazılmaz, yalnızca sonuç raporu döner.
  dryRun: z.boolean().default(true),
  markVerified: z.boolean().default(false),
});
export type FoodBulkImportInput = z.infer<typeof FoodBulkImportInputSchema>;

export const FoodBulkRowStatusSchema = z.enum(["NEW", "UPDATE", "DUPLICATE", "INVALID"]);
export type FoodBulkRowStatus = z.infer<typeof FoodBulkRowStatusSchema>;

export const FoodBulkRowResultSchema = z.object({
  // Dosyadaki satır numarası (başlık satırı 1, ilk veri satırı 2).
  line: z.number().int(),
  name: z.string(),
  status: FoodBulkRowStatusSchema,
  messages: z.array(z.string()),
});
export type FoodBulkRowResult = z.infer<typeof FoodBulkRowResultSchema>;

export const FoodBulkImportResultSchema = z.object({
  dryRun: z.boolean(),
  summary: z.object({
    total: z.number().int(),
    created: z.number().int(),
    updated: z.number().int(),
    skipped: z.number().int(),
    invalid: z.number().int(),
  }),
  rows: z.array(FoodBulkRowResultSchema),
});
export type FoodBulkImportResult = z.infer<typeof FoodBulkImportResultSchema>;

// ── CSV yardımcıları (tarayıcıda ve testlerde kullanılır) ─────────────────────────────

// Excel (UTF-8 BOM'lu) ve Türkçe Excel (noktalı virgül) dahil CSV'yi tablo hâline getirir.
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = { ";": 0, ",": 0, "\t": 0 };
  let inQuotes = false;
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch as keyof typeof counts] += 1;
  }
  const delimiter = (Object.keys(counts) as Array<keyof typeof counts>).sort((a, b) => counts[b] - counts[a])[0];
  const sep = counts[delimiter] > 0 ? delimiter : ";";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export const FOOD_BULK_FIELDS = [
  "name",
  "nameEn",
  "category",
  "calories",
  "protein",
  "carbs",
  "fat",
  "fiber",
  "sugar",
  "servingDescription",
  "servingGramWeight",
] as const;
export type FoodBulkField = (typeof FOOD_BULK_FIELDS)[number];

// Başlık adları (Türkçe/İngilizce) alanlara eşlenir; harf büyüklüğü, boşluk ve Türkçe karakterler önemsizdir.
const HEADER_ALIASES: Record<FoodBulkField, string[]> = {
  name: ["besin", "besinadi", "ad", "isim", "name", "food"],
  nameEn: ["ingilizceadi", "ingilizce", "nameen", "english"],
  category: ["kategori", "category", "grup"],
  calories: ["kcal", "kalori", "enerji", "calories", "energy"],
  protein: ["protein", "proteing"],
  carbs: ["karbonhidrat", "karb", "carbs", "carbohydrate", "karbonhidratg"],
  fat: ["yag", "fat", "yagg"],
  fiber: ["lif", "fiber", "fibre", "lifg"],
  sugar: ["seker", "sugar", "sekerg"],
  servingDescription: ["porsiyon", "porsiyonaciklamasi", "serving"],
  servingGramWeight: ["porsiyongram", "porsiyonagirligi", "servinggrams", "servingweight"],
};

function normalizeHeader(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export interface FoodBulkTable {
  rows: FoodBulkRawRow[];
  // Dosyada bulunamayan zorunlu başlıklar (boşsa dosya kullanılabilir).
  missingRequired: FoodBulkField[];
  // Tanınmayan sütun başlıkları (bilgilendirme için).
  ignoredHeaders: string[];
}

const REQUIRED: FoodBulkField[] = ["name", "category", "calories", "protein", "carbs", "fat"];

// İlk satırı başlık kabul eder, her satırı alan adlarıyla ham metin kaydına çevirir.
export function mapFoodBulkTable(table: string[][]): FoodBulkTable {
  const [header = [], ...body] = table;
  const fieldByIndex = new Map<number, FoodBulkField>();
  const ignoredHeaders: string[] = [];
  header.forEach((raw, index) => {
    const normalized = normalizeHeader(raw);
    const field = FOOD_BULK_FIELDS.find((f) => HEADER_ALIASES[f].includes(normalized));
    if (field && !Array.from(fieldByIndex.values()).includes(field)) fieldByIndex.set(index, field);
    else if (raw.trim()) ignoredHeaders.push(raw.trim());
  });
  const found = new Set(fieldByIndex.values());
  const rows = body.map((cells) => {
    const record: FoodBulkRawRow = {};
    fieldByIndex.forEach((field, index) => {
      record[field] = (cells[index] ?? "").trim();
    });
    return record;
  });
  return { rows, missingRequired: REQUIRED.filter((f) => !found.has(f)), ignoredHeaders };
}

export const FOOD_BULK_TEMPLATE_CSV = `﻿Besin;İngilizce adı;Kategori;kcal;Protein (g);Karbonhidrat (g);Yağ (g);Lif (g);Şeker (g);Porsiyon;Porsiyon gram\r\nHaşlanmış yumurta;Boiled egg;Süt Ürünleri ve Yumurta;155;12,6;1,1;10,6;0;1,1;1 adet;50\r\nÇiğ badem;Raw almond;Kuruyemişler;579;21,2;21,6;49,9;12,5;4,4;10 adet;12\r\n`;
