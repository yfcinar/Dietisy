import { z } from "zod";
import { ActivityLevelSchema, GenderSchema, GoalSchema } from "./client";
import { PersonalEstimateSchema } from "./personal-estimate";

// Herkese açık (giriş gerektirmeyen) kalori ve makro hesaplayıcı. Hesap, danışana özel tahminle aynı
// formülleri kullanır (Mifflin-St Jeor, DSÖ, IOM, EFSA); klinik karar değildir.
export const CalorieCalculatorInputSchema = z.object({
  age: z.coerce.number().int().min(14).max(100),
  gender: GenderSchema,
  heightCm: z.coerce.number().min(100).max(250),
  weightKg: z.coerce.number().min(25).max(400),
  activityLevel: ActivityLevelSchema,
  // Tıbbi hedef genel hesaplayıcıda yoktur: bunu yalnızca diyetisyen belirler.
  goal: GoalSchema.exclude(["MEDICAL"]),
  targetWeightKg: z.coerce.number().min(25).max(400).optional(),
});
export type CalorieCalculatorInput = z.infer<typeof CalorieCalculatorInputSchema>;

export const CalorieCalculatorResultSchema = PersonalEstimateSchema;
export type CalorieCalculatorResult = z.infer<typeof CalorieCalculatorResultSchema>;
