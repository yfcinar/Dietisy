import { FOOD_BULK_TEMPLATE_CSV, FoodBulkImportInputSchema, mapFoodBulkTable, parseCsv } from "./food-bulk";

describe("parseCsv", () => {
  it("noktalı virgül, virgül ve sekme ayırıcılarını başlıktan tanır", () => {
    expect(parseCsv("a;b;c\n1;2;3")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
    expect(parseCsv("a,b,c\n1,2,3")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("tırnaklı hücreleri, içindeki ayırıcıyı, çift tırnağı ve satır sonunu doğru okur; BOM'u atar", () => {
    const table = parseCsv('﻿ad;not\r\n"Ali; Veli";"Dedi ki ""merhaba""\nİkinci satır"\r\n');
    expect(table).toEqual([["ad", "not"], ["Ali; Veli", 'Dedi ki "merhaba"\nİkinci satır']]);
  });

  it("boş satırları atar", () => {
    expect(parseCsv("a;b\n\n1;2\n;\n")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("mapFoodBulkTable", () => {
  it("Türkçe ve İngilizce başlıkları alanlara eşler, tanınmayanları bildirir", () => {
    const table = parseCsv("Besin;Kategori;kcal;Protein (g);Karbonhidrat (g);Yağ (g);Notlar\nElma;Meyveler;52;0,3;13,8;0,2;taze");
    const mapped = mapFoodBulkTable(table);
    expect(mapped.missingRequired).toEqual([]);
    expect(mapped.ignoredHeaders).toEqual(["Notlar"]);
    expect(mapped.rows[0]).toMatchObject({ name: "Elma", category: "Meyveler", calories: "52", protein: "0,3", carbs: "13,8", fat: "0,2" });
  });

  it("zorunlu başlık eksikse bildirir", () => {
    const mapped = mapFoodBulkTable(parseCsv("Besin;kcal\nElma;52"));
    expect(mapped.missingRequired).toEqual(["category", "protein", "carbs", "fat"]);
  });

  it("indirilebilir şablon kendi okuyucusundan hatasız geçer", () => {
    const mapped = mapFoodBulkTable(parseCsv(FOOD_BULK_TEMPLATE_CSV));
    expect(mapped.missingRequired).toEqual([]);
    expect(mapped.rows).toHaveLength(2);
    expect(mapped.rows[0].name).toBe("Haşlanmış yumurta");
  });
});

describe("FoodBulkImportInputSchema", () => {
  const base = { sourceId: "6f0c2c1e-6f5e-4f3e-9d58-0a1b2c3d4e5f", rows: [{ name: "Elma" }] };

  it("varsayılanlar güvenlidir: önizleme, atla, doğrulanmamış", () => {
    expect(FoodBulkImportInputSchema.parse(base)).toMatchObject({ dryRun: true, duplicateMode: "skip", markVerified: false });
  });

  it("boş ve 2000 satırdan büyük listeleri reddeder", () => {
    expect(FoodBulkImportInputSchema.safeParse({ ...base, rows: [] }).success).toBe(false);
    expect(FoodBulkImportInputSchema.safeParse({ ...base, rows: Array.from({ length: 2001 }, () => ({ name: "x" })) }).success).toBe(false);
  });
});
