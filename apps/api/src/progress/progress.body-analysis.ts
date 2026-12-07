import type { BodyAnalysis, BodyFatCategory, BodyRisk } from "@dietisy/shared";

// Vücut analizi: saf fonksiyon. Eşikler:
//  - BKİ: DSÖ (18,5 / 25 / 30). 18 yaş altında sınıf verilmez.
//  - Bel çevresi: DSÖ (erkek ≥94 artmış, ≥102 yüksek; kadın ≥80 artmış, ≥88 yüksek).
//  - Bel/kalça oranı: DSÖ (erkek >0,90, kadın >0,85 → yüksek).
//  - Bel/boy oranı: >0,5 artmış risk, >0,6 yüksek risk.
//  - Vücut yağ oranı: ACE kategorileri (cinsiyete göre).
// UYARI: Tarama amaçlıdır; tanı değildir.

export interface ProgressPoint {
  logDate: string; // YYYY-MM-DD
  weightKg: number | null;
  bodyFatPercent: number | null;
  waistCm: number | null;
  hipCm: number | null;
}

export interface BodyAnalysisInput {
  gender: "MALE" | "FEMALE" | null;
  ageYears: number | null;
  heightCm: number | null;
  logs: ProgressPoint[]; // eskiden yeniye
}

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

function latest(logs: ProgressPoint[], field: keyof Omit<ProgressPoint, "logDate">) {
  for (let i = logs.length - 1; i >= 0; i -= 1) {
    const value = logs[i][field];
    if (value !== null) return { value, date: logs[i].logDate };
  }
  return null;
}

function first(logs: ProgressPoint[], field: keyof Omit<ProgressPoint, "logDate">) {
  for (const log of logs) {
    const value = log[field];
    if (value !== null) return { value, date: log.logDate };
  }
  return null;
}

function waistRisk(gender: "MALE" | "FEMALE", waistCm: number): BodyRisk {
  const [increased, high] = gender === "MALE" ? [94, 102] : [80, 88];
  if (waistCm >= high) return "HIGH";
  if (waistCm >= increased) return "INCREASED";
  return "NORMAL";
}

function bodyFatCategory(gender: "MALE" | "FEMALE", percent: number): BodyFatCategory {
  // alt sınırlar: [temel < , sporcu < , fit < , ortalama < ]
  const [essential, athlete, fitness, average] = gender === "MALE" ? [6, 14, 18, 25] : [14, 21, 25, 32];
  if (percent < essential) return "ESSENTIAL";
  if (percent < athlete) return "ATHLETE";
  if (percent < fitness) return "FITNESS";
  if (percent < average) return "AVERAGE";
  return "OBESE";
}

export function analyzeBody(input: BodyAnalysisInput): BodyAnalysis {
  const { gender, ageYears, heightCm, logs } = input;
  const weight = latest(logs, "weightKg");
  const waist = latest(logs, "waistCm");
  const hip = latest(logs, "hipCm");
  const bodyFat = latest(logs, "bodyFatPercent");

  const missing: BodyAnalysis["missing"] = [];
  if (heightCm === null) missing.push("heightCm");
  if (gender === null) missing.push("gender");
  if (weight === null) missing.push("weightKg");

  const base: BodyAnalysis = {
    ready: missing.length === 0,
    missing,
    gender,
    ageYears,
    heightCm,
    weight,
    bmi: null,
    bmiCategory: null,
    waist,
    waistRisk: null,
    hip,
    waistHipRatio: null,
    waistHipRisk: null,
    waistToHeightRatio: null,
    waistToHeightRisk: null,
    bodyFat,
    bodyFatCategory: null,
    fatMassKg: null,
    leanMassKg: null,
    changes: { fromDate: null, weightKg: null, waistCm: null, bodyFatPercent: null },
    measurementCount: logs.length,
  };
  if (!base.ready || heightCm === null || gender === null || weight === null) return base;

  const heightM = heightCm / 100;
  const bmi = weight.value / (heightM * heightM);
  base.bmi = round(bmi, 1);
  const adult = ageYears === null || ageYears >= 18;
  if (adult) {
    base.bmiCategory = bmi < 18.5 ? "UNDERWEIGHT" : bmi < 25 ? "NORMAL" : bmi < 30 ? "OVERWEIGHT" : "OBESE";
  }

  if (waist) {
    base.waistToHeightRatio = round(waist.value / heightCm, 2);
    base.waistToHeightRisk = base.waistToHeightRatio > 0.6 ? "HIGH" : base.waistToHeightRatio > 0.5 ? "INCREASED" : "NORMAL";
    if (adult) base.waistRisk = waistRisk(gender, waist.value);
    if (hip) {
      base.waistHipRatio = round(waist.value / hip.value, 2);
      if (adult) {
        const limit = gender === "MALE" ? 0.9 : 0.85;
        base.waistHipRisk = base.waistHipRatio > limit ? "HIGH" : "NORMAL";
      }
    }
  }

  if (bodyFat) {
    if (adult) base.bodyFatCategory = bodyFatCategory(gender, bodyFat.value);
    base.fatMassKg = round((weight.value * bodyFat.value) / 100, 1);
    base.leanMassKg = round(weight.value - base.fatMassKg, 1);
  }

  const diff = (a: { value: number; date: string } | null, b: { value: number; date: string } | null) =>
    a && b && a.date !== b.date ? round(b.value - a.value, 1) : null;
  const firstWeight = first(logs, "weightKg");
  base.changes = {
    fromDate: firstWeight && weight && firstWeight.date !== weight.date ? firstWeight.date : null,
    weightKg: diff(firstWeight, weight),
    waistCm: diff(first(logs, "waistCm"), waist),
    bodyFatPercent: diff(first(logs, "bodyFatPercent"), bodyFat),
  };
  return base;
}
