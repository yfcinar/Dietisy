import { z } from "zod";

// Vücut analizi raporu: son ölçümlerden BKİ, bel/kalça oranı, bel/boy oranı, yağ oranı sınıfı ve değişim.
// Sınıflar DSÖ (BKİ, bel, bel/kalça) ve ACE (yağ oranı) kesim değerlerine dayanır; klinik tanı değildir.
export const BodyRiskSchema = z.enum(["NORMAL", "INCREASED", "HIGH"]);
export type BodyRisk = z.infer<typeof BodyRiskSchema>;

export const BODY_RISK_LABELS: Record<BodyRisk, string> = {
  NORMAL: "Normal",
  INCREASED: "Artmış risk",
  HIGH: "Yüksek risk",
};

export const BodyFatCategorySchema = z.enum(["ESSENTIAL", "ATHLETE", "FITNESS", "AVERAGE", "OBESE"]);
export type BodyFatCategory = z.infer<typeof BodyFatCategorySchema>;

export const BODY_FAT_CATEGORY_LABELS: Record<BodyFatCategory, string> = {
  ESSENTIAL: "Temel yağ düzeyi",
  ATHLETE: "Sporcu",
  FITNESS: "Fit",
  AVERAGE: "Ortalama",
  OBESE: "Yüksek (obez aralığı)",
};

const MetricSchema = z.object({ value: z.number(), date: z.string() });

export const BodyAnalysisSchema = z.object({
  // false ise boy, cinsiyet ya da kilo eksik olduğu için hesap yapılamadı.
  ready: z.boolean(),
  missing: z.array(z.enum(["heightCm", "gender", "birthDate", "weightKg"])),
  gender: z.enum(["MALE", "FEMALE"]).nullable(),
  ageYears: z.number().int().nullable(),
  heightCm: z.number().nullable(),
  weight: MetricSchema.nullable(),
  bmi: z.number().nullable(),
  // 18 yaş altında BKİ sınıfı verilmez (persentil eğrileri gerekir).
  bmiCategory: z.enum(["UNDERWEIGHT", "NORMAL", "OVERWEIGHT", "OBESE"]).nullable(),
  waist: MetricSchema.nullable(),
  waistRisk: BodyRiskSchema.nullable(),
  hip: MetricSchema.nullable(),
  waistHipRatio: z.number().nullable(),
  waistHipRisk: BodyRiskSchema.nullable(),
  waistToHeightRatio: z.number().nullable(),
  waistToHeightRisk: BodyRiskSchema.nullable(),
  bodyFat: MetricSchema.nullable(),
  bodyFatCategory: BodyFatCategorySchema.nullable(),
  fatMassKg: z.number().nullable(),
  leanMassKg: z.number().nullable(),
  // İlk ölçümden son ölçüme değişim (yalnızca iki ölçüm de varsa).
  changes: z.object({
    fromDate: z.string().nullable(),
    weightKg: z.number().nullable(),
    waistCm: z.number().nullable(),
    bodyFatPercent: z.number().nullable(),
  }),
  measurementCount: z.number().int(),
});
export type BodyAnalysis = z.infer<typeof BodyAnalysisSchema>;
