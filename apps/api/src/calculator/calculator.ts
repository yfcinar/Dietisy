import type { BmrBmiCategory, BmrCalculatorInput, BmrCalculatorResult, BmrFormulaResult, BmrGender } from "@dietisy/shared";

// Bazal metabolizma hızı (BMH): beş yaygın formül yan yana. Hepsi saf fonksiyondur (test edilebilir).
// Dayanaklar:
//  - WHO: FAO/WHO/UNU 1985 yaş-cinsiyet denklemleri (yalnızca kilo).
//  - Schofield (1985): MJ/gün denklemleri, 1 MJ = 239,006 kcal.
//  - Harris-Benedict (1919, yeniden değerlendirilmiş katsayılarla), Mifflin-St Jeor (1990).
//  - WHO-Pratik: kaba kural, erkekte 1 kcal/kg/saat, kadında 0,9 kcal/kg/saat.
// UYARI: Hepsi tahmindir; bireyde %10-20 sapma olabilir. Klinik karar değildir.

const KCAL_PER_MJ = 239.006;
const NORMAL_BMI_MID = 21.7; // DSÖ normal aralığı 18,5-24,9'un orta noktası

type AgeBand = "10-18" | "18-30" | "30-60" | "60+";

function ageBand(age: number): AgeBand {
  if (age < 18) return "10-18";
  if (age < 30) return "18-30";
  if (age <= 60) return "30-60";
  return "60+";
}

// FAO/WHO/UNU 1985: kcal/gün = a × kilo + b
const WHO_COEFFICIENTS: Record<BmrGender, Record<AgeBand, [number, number]>> = {
  MALE: { "10-18": [17.5, 651], "18-30": [15.3, 679], "30-60": [11.6, 879], "60+": [13.5, 487] },
  FEMALE: { "10-18": [12.2, 746], "18-30": [14.7, 496], "30-60": [8.7, 829], "60+": [10.5, 596] },
};

// Schofield 1985: MJ/gün = a × kilo + b
const SCHOFIELD_COEFFICIENTS: Record<BmrGender, Record<AgeBand, [number, number]>> = {
  MALE: { "10-18": [0.074, 2.754], "18-30": [0.063, 2.896], "30-60": [0.048, 3.653], "60+": [0.049, 2.459] },
  FEMALE: { "10-18": [0.056, 2.898], "18-30": [0.062, 2.036], "30-60": [0.034, 3.538], "60+": [0.038, 2.755] },
};

const round1 = (value: number) => Math.round(value * 10) / 10;
const round2 = (value: number) => Math.round(value * 100) / 100;

export function bmiCategory(bmi: number): BmrBmiCategory {
  if (bmi < 18.5) return "UNDERWEIGHT";
  if (bmi < 25) return "NORMAL";
  if (bmi < 30) return "OVERWEIGHT";
  if (bmi < 35) return "OBESE_1";
  if (bmi < 40) return "OBESE_2";
  return "OBESE_3";
}

export function calculateBmr(input: BmrCalculatorInput): BmrCalculatorResult {
  const { age, gender, heightCm, weightKg, activityFactor } = input;
  const heightM = heightCm / 100;
  const band = ageBand(age);

  const [whoA, whoB] = WHO_COEFFICIENTS[gender][band];
  const [schA, schB] = SCHOFIELD_COEFFICIENTS[gender][band];

  const bmrByFormula: Array<{ key: BmrFormulaResult["key"]; label: string; basis: string; bmr: number }> = [
    {
      key: "WHO",
      label: "WHO",
      basis: "FAO/WHO/UNU (1985) yaş ve cinsiyete göre kilo denklemi",
      bmr: whoA * weightKg + whoB,
    },
    {
      key: "WHO_PRACTICAL",
      label: "WHO-Pratik",
      basis: "Kaba kural: erkekte 1, kadında 0,9 kcal/kg/saat",
      bmr: (gender === "MALE" ? 24 : 21.6) * weightKg,
    },
    {
      key: "HARRIS_BENEDICT",
      label: "Harris-Benedict",
      basis: "Harris ve Benedict (1919), yeniden değerlendirilmiş katsayılar",
      bmr:
        gender === "MALE"
          ? 66.47 + 13.75 * weightKg + 5.003 * heightCm - 6.755 * age
          : 655.1 + 9.563 * weightKg + 1.85 * heightCm - 4.676 * age,
    },
    {
      key: "SCHOFIELD",
      label: "Schofield",
      basis: "Schofield (1985) MJ/gün denklemi, kcal'e çevrilmiş",
      bmr: (schA * weightKg + schB) * KCAL_PER_MJ,
    },
    {
      key: "MIFFLIN",
      label: "Mifflin",
      basis: "Mifflin-St Jeor (1990); ADA derlemesinde en sık doğru bulunan denklem",
      bmr: 10 * weightKg + 6.25 * heightCm - 5 * age + (gender === "MALE" ? 5 : -161),
    },
  ];

  const formulas: BmrFormulaResult[] = bmrByFormula.map((f) => ({
    key: f.key,
    label: f.label,
    basis: f.basis,
    bmrKcal: round1(f.bmr),
    kcal: round1(f.bmr * activityFactor),
  }));

  const bmi = weightKg / (heightM * heightM);
  return {
    activityFactor,
    bmi: round2(bmi),
    bmiCategory: bmiCategory(bmi),
    idealWeightKg: round2(NORMAL_BMI_MID * heightM * heightM),
    healthyWeightMinKg: round1(18.5 * heightM * heightM),
    healthyWeightMaxKg: round1(24.9 * heightM * heightM),
    formulas,
    averageKcal: round1(formulas.reduce((sum, f) => sum + f.kcal, 0) / formulas.length),
  };
}
