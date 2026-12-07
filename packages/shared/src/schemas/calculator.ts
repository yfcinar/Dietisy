import { z } from "zod";

// Herkese açık (giriş gerektirmeyen) bazal metabolizma (BMH) hesaplayıcısı: beş yaygın formül yan yana
// verilir, her biri fiziksel aktivite (FA) katsayısıyla çarpılır. Sonuçlar klinik karar değildir.
export const BmrGenderSchema = z.enum(["MALE", "FEMALE"]);
export type BmrGender = z.infer<typeof BmrGenderSchema>;

export const BMR_ACTIVITY_MIN = 1;
export const BMR_ACTIVITY_MAX = 2.4;

export const BmrCalculatorInputSchema = z.object({
  age: z.coerce.number().int().min(10).max(100),
  gender: BmrGenderSchema,
  heightCm: z.coerce.number().min(100).max(250),
  weightKg: z.coerce.number().min(25).max(400),
  // FA katsayısı: 1,0 = yalnızca bazal metabolizma; 1,2 hareketsiz … 1,9 çok aktif.
  activityFactor: z.coerce.number().min(BMR_ACTIVITY_MIN).max(BMR_ACTIVITY_MAX).default(1),
});
export type BmrCalculatorInput = z.infer<typeof BmrCalculatorInputSchema>;

export const BmrBmiCategorySchema = z.enum(["UNDERWEIGHT", "NORMAL", "OVERWEIGHT", "OBESE_1", "OBESE_2", "OBESE_3"]);
export type BmrBmiCategory = z.infer<typeof BmrBmiCategorySchema>;

export const BMR_BMI_CATEGORY_LABELS: Record<BmrBmiCategory, string> = {
  UNDERWEIGHT: "Zayıf",
  NORMAL: "Normal",
  OVERWEIGHT: "Kilolu",
  OBESE_1: "Obez (1. derece)",
  OBESE_2: "Obez (2. derece)",
  OBESE_3: "Aşırı obez (3. derece)",
};

export const BmrFormulaKeySchema = z.enum(["WHO", "WHO_PRACTICAL", "HARRIS_BENEDICT", "SCHOFIELD", "MIFFLIN"]);
export type BmrFormulaKey = z.infer<typeof BmrFormulaKeySchema>;

export const BmrFormulaResultSchema = z.object({
  key: BmrFormulaKeySchema,
  label: z.string(),
  // BMH × FA katsayısı (kcal/gün), 1 ondalık.
  kcal: z.number(),
  // Aktivite katsayısı uygulanmadan önceki bazal metabolizma hızı.
  bmrKcal: z.number(),
  // Formülün tanımı ve dayanağı (kısa).
  basis: z.string(),
});
export type BmrFormulaResult = z.infer<typeof BmrFormulaResultSchema>;

export const BmrCalculatorResultSchema = z.object({
  activityFactor: z.number(),
  bmi: z.number(),
  bmiCategory: BmrBmiCategorySchema,
  // İdeal ağırlık: DSÖ normal BKİ aralığının orta noktasına (21,7) göre.
  idealWeightKg: z.number(),
  healthyWeightMinKg: z.number(),
  healthyWeightMaxKg: z.number(),
  formulas: z.array(BmrFormulaResultSchema),
  averageKcal: z.number(),
});
export type BmrCalculatorResult = z.infer<typeof BmrCalculatorResultSchema>;
