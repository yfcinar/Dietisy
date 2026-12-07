import { BmrCalculatorInputSchema } from "@dietisy/shared";
import { bmiCategory, calculateBmr } from "./calculator";

const kcalOf = (result: ReturnType<typeof calculateBmr>, key: string) => result.formulas.find((f) => f.key === key)!.kcal;

describe("calculateBmr", () => {
  // Referans örnek: 23 yaş, erkek, 167 cm, 70 kg, FA 1,0 (elle doğrulanmış)
  const reference = calculateBmr({ age: 23, gender: "MALE", heightCm: 167, weightKg: 70, activityFactor: 1 });

  it("beş formülü elle doğrulanabilir değerlerle hesaplar", () => {
    expect(kcalOf(reference, "WHO")).toBe(1750); // 15,3×70 + 679
    expect(kcalOf(reference, "WHO_PRACTICAL")).toBe(1680); // 24×70
    expect(kcalOf(reference, "HARRIS_BENEDICT")).toBe(1709.1); // 66,47 + 13,75×70 + 5,003×167 − 6,755×23
    expect(kcalOf(reference, "SCHOFIELD")).toBe(1746.2); // (0,063×70 + 2,896) × 239,006
    expect(kcalOf(reference, "MIFFLIN")).toBe(1633.8); // 10×70 + 6,25×167 − 5×23 + 5
    expect(reference.averageKcal).toBe(1703.8);
  });

  it("BKİ, kategori ve sağlıklı kilo aralığını verir", () => {
    expect(reference.bmi).toBe(25.1);
    expect(reference.bmiCategory).toBe("OVERWEIGHT");
    expect(reference.healthyWeightMinKg).toBe(51.6);
    expect(reference.healthyWeightMaxKg).toBe(69.4);
    expect(reference.idealWeightKg).toBe(60.52); // 21,7 × 1,67²
  });

  it("FA katsayısı sonucu çarpar, bazal değeri korur", () => {
    const active = calculateBmr({ age: 23, gender: "MALE", heightCm: 167, weightKg: 70, activityFactor: 1.5 });
    expect(kcalOf(active, "MIFFLIN")).toBe(2450.6); // 1633,75 × 1,5
    expect(active.formulas.find((f) => f.key === "MIFFLIN")!.bmrKcal).toBe(1633.8);
  });

  it("kadın formüllerini kullanır", () => {
    const f = calculateBmr({ age: 35, gender: "FEMALE", heightCm: 165, weightKg: 60, activityFactor: 1 });
    expect(kcalOf(f, "WHO")).toBe(1351); // 8,7×60 + 829
    expect(kcalOf(f, "WHO_PRACTICAL")).toBe(1296); // 21,6×60
    expect(kcalOf(f, "MIFFLIN")).toBe(1295.3); // 10×60 + 6,25×165 − 5×35 − 161 = 1295,25
  });

  it("yaş bandı sınırlarında doğru katsayıyı seçer", () => {
    const at = (age: number) => kcalOf(calculateBmr({ age, gender: "MALE", heightCm: 175, weightKg: 70, activityFactor: 1 }), "WHO");
    expect(at(17)).toBe(17.5 * 70 + 651);
    expect(at(18)).toBe(15.3 * 70 + 679);
    expect(at(30)).toBe(11.6 * 70 + 879);
    expect(at(60)).toBe(11.6 * 70 + 879);
    expect(at(61)).toBe(13.5 * 70 + 487);
  });
});

describe("bmiCategory", () => {
  it("DSÖ sınıflarını uygular", () => {
    expect(bmiCategory(18.4)).toBe("UNDERWEIGHT");
    expect(bmiCategory(18.5)).toBe("NORMAL");
    expect(bmiCategory(25)).toBe("OVERWEIGHT");
    expect(bmiCategory(30)).toBe("OBESE_1");
    expect(bmiCategory(35)).toBe("OBESE_2");
    expect(bmiCategory(40)).toBe("OBESE_3");
  });
});

describe("BmrCalculatorInputSchema", () => {
  const base = { age: 23, gender: "MALE", heightCm: 167, weightKg: 70 };
  it("FA katsayısını varsayılan 1 yapar ve metin sayıları çevirir", () => {
    expect(BmrCalculatorInputSchema.parse({ ...base, age: "23", weightKg: "70.5" })).toMatchObject({ age: 23, weightKg: 70.5, activityFactor: 1 });
  });
  it("sınır dışı değerleri reddeder", () => {
    expect(BmrCalculatorInputSchema.safeParse({ ...base, age: 9 }).success).toBe(false);
    expect(BmrCalculatorInputSchema.safeParse({ ...base, activityFactor: 3 }).success).toBe(false);
    expect(BmrCalculatorInputSchema.safeParse({ ...base, gender: "OTHER" }).success).toBe(false);
    expect(BmrCalculatorInputSchema.safeParse({ ...base, heightCm: 50 }).success).toBe(false);
  });
});
