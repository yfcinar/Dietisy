import { z } from "zod";

// Diyet planı mikro besin analizi: günlük vitamin/mineral toplamları, yaş-cinsiyete göre referans alım
// ile karşılaştırma. Referanslar IOM/NASEM DRI (RDA/AI) ve DSÖ (sodyum üst sınırı) değerleridir; klinik karar değildir.

export const MICRO_NUTRIENT_KEYS = [
  "vitA",
  "vitC",
  "vitD",
  "vitE",
  "vitK",
  "vitB6",
  "vitB12",
  "folate",
  "calcium",
  "iron",
  "magnesium",
  "potassium",
  "sodium",
  "zinc",
] as const;
export type MicroNutrientKey = (typeof MICRO_NUTRIENT_KEYS)[number];

export const NutrientStatusSchema = z.enum(["LOW", "BORDERLINE", "OK", "HIGH", "NO_DATA"]);
export type NutrientStatus = z.infer<typeof NutrientStatusSchema>;

export const NUTRIENT_STATUS_LABELS: Record<NutrientStatus, string> = {
  LOW: "Hedefin altında",
  BORDERLINE: "Sınırda",
  OK: "Yeterli",
  HIGH: "Üst sınırın üstünde",
  NO_DATA: "Veri yok",
};

export const NutrientAnalysisRowSchema = z.object({
  key: z.enum(MICRO_NUTRIENT_KEYS),
  label: z.string(),
  unit: z.string(),
  amount: z.number(),
  reference: z.number(),
  // MIN: en az bu kadar alınmalı (RDA/AI); MAX: bu değerin altında kalınmalı (sodyum).
  kind: z.enum(["MIN", "MAX"]),
  percent: z.number(),
  status: NutrientStatusSchema,
});
export type NutrientAnalysisRow = z.infer<typeof NutrientAnalysisRowSchema>;

export const NutrientAnalysisDaySchema = z.object({
  dayNumber: z.number().int(),
  itemCount: z.number().int(),
  // Mikro besin verisi olan kalem sayısı (eksik veri düşük sonuç gibi görünebilir).
  coveredItemCount: z.number().int(),
  nutrients: z.array(NutrientAnalysisRowSchema),
});
export type NutrientAnalysisDay = z.infer<typeof NutrientAnalysisDaySchema>;

export const PlanNutrientAnalysisSchema = z.object({
  dietPlanId: z.string().uuid(),
  reference: z.object({
    gender: z.enum(["MALE", "FEMALE"]),
    ageYears: z.number().int(),
    // CLIENT: danışanın profilinden; DEFAULT/INPUT: elle seçilen ya da varsayılan yetişkin.
    source: z.enum(["CLIENT", "INPUT", "DEFAULT"]),
  }),
  days: z.array(NutrientAnalysisDaySchema),
  // Besin içeren günlerin ortalaması (plan genelinde tipik bir gün).
  average: z.array(NutrientAnalysisRowSchema),
});
export type PlanNutrientAnalysis = z.infer<typeof PlanNutrientAnalysisSchema>;

export const PlanNutrientAnalysisInputSchema = z.object({
  dietPlanId: z.string().uuid(),
  // Plan danışana bağlı değilse ya da profilde yoksa kullanılacak referans.
  gender: z.enum(["MALE", "FEMALE"]).optional(),
  ageYears: z.coerce.number().int().min(14).max(100).optional(),
});
export type PlanNutrientAnalysisInput = z.infer<typeof PlanNutrientAnalysisInputSchema>;
