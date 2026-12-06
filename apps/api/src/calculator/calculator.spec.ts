import { CalorieCalculatorInputSchema } from "@dietisy/shared";
import { calculateCalories } from "./calculator";

const NOW = new Date("2026-12-07T10:00:00Z");

const base = {
  age: 30,
  gender: "MALE" as const,
  heightCm: 180,
  weightKg: 80,
  activityLevel: "MODERATE" as const,
  goal: "MAINTENANCE" as const,
};

describe("calculateCalories (herkese açık hesaplayıcı)", () => {
  it("Mifflin-St Jeor ile BMR ve TDEE'yi elle doğrulanabilir hesaplar", () => {
    const result = calculateCalories(base, NOW);
    // BMR = 10×80 + 6,25×180 − 5×30 + 5 = 1780; TDEE = 1780 × 1,55 = 2759
    expect(result.ready).toBe(true);
    expect(result.inputs?.ageYears).toBe(30);
    expect(result.energy?.bmr).toBe(1780);
    expect(result.energy?.tdee).toBe(2759);
    expect(result.energy?.targetCalories).toBe(2760);
  });

  it("kadın formülünü ve kilo verme açığını uygular", () => {
    const result = calculateCalories(
      { ...base, gender: "FEMALE", heightCm: 165, weightKg: 70, activityLevel: "LIGHT", goal: "WEIGHT_LOSS" },
      NOW,
    );
    // BMR = 700 + 1031,25 − 150 − 161 = 1420 (yuvarlama); açık, TDEE'nin altında
    expect(result.energy?.bmr).toBe(1420);
    expect(result.energy!.targetCalories).toBeLessThan(result.energy!.tdee);
    expect(result.macros!.proteinG).toBeGreaterThan(0);
    expect(result.water?.ml).toBeGreaterThan(0);
  });

  it("makrolar kaloriyi yaklaşık olarak tutar", () => {
    const result = calculateCalories(base, NOW);
    const { proteinG, carbsG, fatG } = result.macros!;
    const kcal = proteinG * 4 + carbsG * 4 + fatG * 9;
    expect(Math.abs(kcal - result.energy!.targetCalories)).toBeLessThan(40);
  });

  it("hedef kilo verilirse haftalık değişimi ve süreyi verir", () => {
    const result = calculateCalories({ ...base, goal: "WEIGHT_LOSS", weightKg: 95, targetWeightKg: 85 }, NOW);
    expect(result.body?.weeklyChangeKg).toBeLessThan(0);
    expect(result.body?.weeksToGoal).toBeGreaterThan(0);
  });

  it("doğum günü bugünse yaşı doğru hesaplar (gün sınırı)", () => {
    const result = calculateCalories({ ...base, age: 25 }, new Date("2026-02-28T23:59:00Z"));
    expect(result.inputs?.ageYears).toBe(25);
  });
});

describe("CalorieCalculatorInputSchema", () => {
  it("geçerli girdiyi kabul eder ve metin sayıları sayıya çevirir", () => {
    const parsed = CalorieCalculatorInputSchema.parse({ ...base, age: "30", heightCm: "180", weightKg: "80.5" });
    expect(parsed.weightKg).toBe(80.5);
  });

  it("14 yaş altını, uç boy/kiloyu ve tıbbi hedefi reddeder", () => {
    expect(CalorieCalculatorInputSchema.safeParse({ ...base, age: 13 }).success).toBe(false);
    expect(CalorieCalculatorInputSchema.safeParse({ ...base, heightCm: 50 }).success).toBe(false);
    expect(CalorieCalculatorInputSchema.safeParse({ ...base, weightKg: 1000 }).success).toBe(false);
    expect(CalorieCalculatorInputSchema.safeParse({ ...base, goal: "MEDICAL" }).success).toBe(false);
  });
});
