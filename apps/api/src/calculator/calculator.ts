import type { CalorieCalculatorInput, CalorieCalculatorResult } from "@dietisy/shared";
import { computePersonalEstimate } from "../clients/personal-estimate";

// Giriş gerektirmeyen hesaplayıcı: yaş doğrudan verilir, doğum tarihi aynı gün/ay ile yaşa göre türetilir.
// Hesap, danışana özel tahminle aynı saf fonksiyonu kullanır (tek doğruluk kaynağı).
export function calculateCalories(input: CalorieCalculatorInput, now: Date = new Date()): CalorieCalculatorResult {
  const birthDate = new Date(Date.UTC(now.getUTCFullYear() - input.age, now.getUTCMonth(), now.getUTCDate()));
  return computePersonalEstimate({
    birthDate,
    gender: input.gender,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
    weightSource: "PROFILE",
    weightDate: null,
    activityLevel: input.activityLevel,
    goal: input.goal,
    targetWeightKg: input.targetWeightKg ?? null,
    hasMedicalNotes: false,
    dietitianPlanCalories: null,
    now,
  });
}
