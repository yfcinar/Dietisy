import { z } from "zod";
import { ActivityLevelSchema, GenderSchema, GoalSchema } from "./client";
import { MealTypeSchema } from "./diet-plan";

// Danışana özel TAHMİNİ günlük değerler (enerji, makro, su, lif, üst sınırlar). Bunlar klinik karar
// değildir: genel formüllerle (Mifflin-St Jeor, WHO, IOM) profildeki bilgilerden hesaplanır ve
// diyetisyenin planı/yönlendirmesi her zaman önceliklidir.

export const PersonalEstimateFieldSchema = z.enum([
  "birthDate",
  "heightCm",
  "weightKg",
  "gender",
  "activityLevel",
  "goal",
]);
export type PersonalEstimateField = z.infer<typeof PersonalEstimateFieldSchema>;

export const PERSONAL_ESTIMATE_FIELD_LABELS: Record<PersonalEstimateField, string> = {
  birthDate: "Doğum tarihi",
  heightCm: "Boy",
  weightKg: "Kilo",
  gender: "Cinsiyet",
  activityLevel: "Aktivite düzeyi",
  goal: "Hedef",
};

export const BmiCategorySchema = z.enum(["UNDERWEIGHT", "NORMAL", "OVERWEIGHT", "OBESE"]);
export type BmiCategory = z.infer<typeof BmiCategorySchema>;

export const BMI_CATEGORY_LABELS: Record<BmiCategory, string> = {
  UNDERWEIGHT: "Zayıf",
  NORMAL: "Normal",
  OVERWEIGHT: "Fazla kilolu",
  OBESE: "Obez",
};

export const WeightSourceSchema = z.enum(["PROGRESS_LOG", "PROFILE"]);
export type WeightSource = z.infer<typeof WeightSourceSchema>;

export const PersonalEstimateSchema = z.object({
  // false ise hesap yapılamadı: neden `missing` (eksik zorunlu alanlar) veya `invalidReason`.
  ready: z.boolean(),
  // Hesap için zorunlu olup profilde olmayan alanlar (ready=false iken dolu).
  missing: z.array(PersonalEstimateFieldSchema),
  invalidReason: z.string().nullable(),
  // Eksik olduğu için varsayılan değerle hesaplanan opsiyonel alanlar (gerekçeleriyle birlikte).
  assumptions: z.array(z.string()),
  warnings: z.array(z.string()),
  inputs: z
    .object({
      ageYears: z.number().int(),
      gender: GenderSchema,
      heightCm: z.number(),
      weightKg: z.number(),
      weightSource: WeightSourceSchema,
      weightDate: z.string().nullable(),
      activityLevel: ActivityLevelSchema,
      goal: GoalSchema,
      targetWeightKg: z.number().nullable(),
    })
    .nullable(),
  energy: z
    .object({
      bmr: z.number().int(),
      tdee: z.number().int(),
      targetCalories: z.number().int(),
      calorieMin: z.number().int(),
      calorieMax: z.number().int(),
      // Hedefin TDEE'ye göre yüzde farkı (negatif: açık, pozitif: fazla).
      adjustmentPct: z.number(),
    })
    .nullable(),
  body: z
    .object({
      bmi: z.number(),
      // 18 yaş altında BMI sınıflaması yapılmaz (yüzdelik eğrileri gerekir).
      bmiCategory: BmiCategorySchema.nullable(),
      healthyWeightMinKg: z.number().nullable(),
      healthyWeightMaxKg: z.number().nullable(),
      // Hedef kiloya ulaşma tahmini: haftalık değişim (kg, eksi = verme) ve süre (hafta).
      weeklyChangeKg: z.number().nullable(),
      weeksToGoal: z.number().int().nullable(),
    })
    .nullable(),
  macros: z
    .object({
      proteinG: z.number().int(),
      carbsG: z.number().int(),
      fatG: z.number().int(),
      proteinPct: z.number().int(),
      carbsPct: z.number().int(),
      fatPct: z.number().int(),
      fiberG: z.number().int(),
    })
    .nullable(),
  water: z.object({ ml: z.number().int(), glasses: z.number().int() }).nullable(),
  limits: z
    .object({
      sodiumMgMax: z.number().int(),
      addedSugarGMax: z.number().int(),
      saturatedFatGMax: z.number().int(),
    })
    .nullable(),
  meals: z.array(z.object({ mealType: MealTypeSchema, calories: z.number().int() })),
  // Aktif diyet planının kalori hedefi (varsa); diyetisyenin planı tahminden önceliklidir.
  dietitianPlanCalories: z.number().int().nullable(),
});
export type PersonalEstimate = z.infer<typeof PersonalEstimateSchema>;
