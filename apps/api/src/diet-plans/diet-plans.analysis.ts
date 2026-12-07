import type {
  MeasurementUnit,
  MicroNutrientKey,
  NutrientAnalysisDay,
  NutrientAnalysisRow,
  NutrientStatus,
  PlanNutrientAnalysis,
} from "@dietisy/shared";
import type { DietPlanWithHierarchy } from "./diet-plans.mapper";

// Mikro besin analizi: saf fonksiyonlar. Besin verisi USDA'da 100 g başına JSON olarak tutulur
// (vitamins/minerals, anahtarlar Türkçe etiketlidir).

interface NutrientDef {
  key: MicroNutrientKey;
  label: string;
  unit: string;
  // NutrientData.vitamins/minerals içindeki anahtar
  source: "vitamins" | "minerals";
  field: string;
  kind: "MIN" | "MAX";
}

export const NUTRIENT_DEFS: NutrientDef[] = [
  { key: "vitA", label: "A vitamini", unit: "µg RAE", source: "vitamins", field: "A Vitamini (µg RAE)", kind: "MIN" },
  { key: "vitC", label: "C vitamini", unit: "mg", source: "vitamins", field: "C Vitamini (mg)", kind: "MIN" },
  { key: "vitD", label: "D vitamini", unit: "µg", source: "vitamins", field: "D Vitamini (µg)", kind: "MIN" },
  { key: "vitE", label: "E vitamini", unit: "mg", source: "vitamins", field: "E Vitamini (mg)", kind: "MIN" },
  { key: "vitK", label: "K vitamini", unit: "µg", source: "vitamins", field: "K Vitamini (µg)", kind: "MIN" },
  { key: "vitB6", label: "B6 vitamini", unit: "mg", source: "vitamins", field: "B6 Vitamini (mg)", kind: "MIN" },
  { key: "vitB12", label: "B12 vitamini", unit: "µg", source: "vitamins", field: "B12 Vitamini (µg)", kind: "MIN" },
  { key: "folate", label: "Folat", unit: "µg", source: "vitamins", field: "Folat (µg)", kind: "MIN" },
  { key: "calcium", label: "Kalsiyum", unit: "mg", source: "minerals", field: "Kalsiyum (mg)", kind: "MIN" },
  { key: "iron", label: "Demir", unit: "mg", source: "minerals", field: "Demir (mg)", kind: "MIN" },
  { key: "magnesium", label: "Magnezyum", unit: "mg", source: "minerals", field: "Magnezyum (mg)", kind: "MIN" },
  { key: "potassium", label: "Potasyum", unit: "mg", source: "minerals", field: "Potasyum (mg)", kind: "MIN" },
  { key: "zinc", label: "Çinko", unit: "mg", source: "minerals", field: "Çinko (mg)", kind: "MIN" },
  { key: "sodium", label: "Sodyum", unit: "mg", source: "minerals", field: "Sodyum (mg)", kind: "MAX" },
];

// Günlük referans alım: IOM/NASEM DRI (RDA; K ve potasyum için AI). Sodyum için DSÖ <2000 mg üst sınırı.
// 14 yaş altı için DRI bantları farklıdır; bu araç 14+ içindir (daha küçüklerde 14-18 bandı yaklaşık kullanılır).
export function dailyReference(gender: "MALE" | "FEMALE", ageYears: number): Record<MicroNutrientKey, number> {
  const male = gender === "MALE";
  const teen = ageYears < 19;
  return {
    vitA: male ? 900 : 700,
    vitC: teen ? (male ? 75 : 65) : male ? 90 : 75,
    vitD: ageYears >= 71 ? 20 : 15,
    vitE: 15,
    vitK: teen ? 75 : male ? 120 : 90,
    vitB6: teen ? (male ? 1.3 : 1.2) : ageYears <= 50 ? 1.3 : male ? 1.7 : 1.5,
    vitB12: 2.4,
    folate: 400,
    calcium: teen ? 1300 : male ? (ageYears >= 71 ? 1200 : 1000) : ageYears >= 51 ? 1200 : 1000,
    iron: teen ? (male ? 11 : 15) : male ? 8 : ageYears <= 50 ? 18 : 8,
    magnesium: teen ? (male ? 410 : 360) : male ? (ageYears <= 30 ? 400 : 420) : ageYears <= 30 ? 310 : 320,
    potassium: teen ? (male ? 3000 : 2300) : male ? 3400 : 2600,
    zinc: male ? 11 : teen ? 9 : 8,
    sodium: 2000,
  };
}

export function statusOf(kind: "MIN" | "MAX", percent: number, hasData: boolean): NutrientStatus {
  if (!hasData) return "NO_DATA";
  if (kind === "MAX") return percent > 100 ? "HIGH" : "OK";
  if (percent < 67) return "LOW";
  if (percent < 100) return "BORDERLINE";
  return "OK";
}

type Micros = Partial<Record<MicroNutrientKey, number>>;

function gramEquivalent(unit: MeasurementUnit, quantity: number, servingGramWeight: number | null): number {
  return unit === "GRAM" || unit === "ML" ? quantity : (servingGramWeight ?? 100) * quantity;
}

// Bir besinin (100 g başına JSON) verilen gram miktarındaki mikro besinleri.
function foodMicros(
  nutrientData: { vitamins: unknown; minerals: unknown } | null,
  grams: number,
): { micros: Micros; covered: boolean } {
  if (!nutrientData || (!nutrientData.vitamins && !nutrientData.minerals)) return { micros: {}, covered: false };
  const factor = grams / 100;
  const micros: Micros = {};
  for (const def of NUTRIENT_DEFS) {
    const source = nutrientData[def.source] as Record<string, number> | null;
    const value = source?.[def.field];
    if (typeof value === "number") micros[def.key] = value * factor;
  }
  return { micros, covered: true };
}

function addMicros(target: Micros, add: Micros): void {
  for (const [key, value] of Object.entries(add) as Array<[MicroNutrientKey, number]>) {
    target[key] = (target[key] ?? 0) + value;
  }
}

export interface DayMicroTotals {
  dayNumber: number;
  itemCount: number;
  coveredItemCount: number;
  totals: Micros;
}

// Planın her günü için mikro besin toplamları (tarifler malzemelerine açılır, porsiyon sayısına bölünür).
export function computeDayMicros(plan: DietPlanWithHierarchy): DayMicroTotals[] {
  return plan.days.map((day) => {
    const totals: Micros = {};
    let itemCount = 0;
    let coveredItemCount = 0;
    for (const meal of day.meals) {
      for (const item of meal.items) {
        itemCount += 1;
        const quantity = Number(item.quantity);
        if (item.recipe) {
          let allCovered = item.recipe.ingredients.length > 0;
          const recipeTotals: Micros = {};
          for (const ingredient of item.recipe.ingredients) {
            const grams = gramEquivalent(
              ingredient.unit as MeasurementUnit,
              Number(ingredient.quantity),
              ingredient.foodItem.servingGramWeight === null ? null : Number(ingredient.foodItem.servingGramWeight),
            );
            const { micros, covered } = foodMicros(ingredient.foodItem.nutrientData, grams);
            if (!covered) allCovered = false;
            addMicros(recipeTotals, micros);
          }
          const perServing = item.recipe.servings || 1;
          addMicros(
            totals,
            Object.fromEntries(Object.entries(recipeTotals).map(([k, v]) => [k, (v / perServing) * quantity])) as Micros,
          );
          if (allCovered) coveredItemCount += 1;
        } else if (item.foodItem) {
          const grams = gramEquivalent(
            item.unit as MeasurementUnit,
            quantity,
            item.foodItem.servingGramWeight === null ? null : Number(item.foodItem.servingGramWeight),
          );
          const { micros, covered } = foodMicros(item.foodItem.nutrientData, grams);
          addMicros(totals, micros);
          if (covered) coveredItemCount += 1;
        }
      }
    }
    return { dayNumber: day.dayNumber, itemCount, coveredItemCount, totals };
  });
}

const round1 = (value: number) => Math.round(value * 10) / 10;

function toRows(totals: Micros, reference: Record<MicroNutrientKey, number>, hasData: boolean): NutrientAnalysisRow[] {
  return NUTRIENT_DEFS.map((def) => {
    const amount = totals[def.key] ?? 0;
    const ref = reference[def.key];
    const percent = Math.round((amount / ref) * 100);
    return {
      key: def.key,
      label: def.label,
      unit: def.unit,
      amount: round1(amount),
      reference: ref,
      kind: def.kind,
      percent,
      status: statusOf(def.kind, percent, hasData),
    };
  });
}

export function buildPlanAnalysis(
  plan: DietPlanWithHierarchy,
  reference: PlanNutrientAnalysis["reference"],
): PlanNutrientAnalysis {
  const ref = dailyReference(reference.gender, reference.ageYears);
  const perDay = computeDayMicros(plan);

  const days: NutrientAnalysisDay[] = perDay.map((day) => ({
    dayNumber: day.dayNumber,
    itemCount: day.itemCount,
    coveredItemCount: day.coveredItemCount,
    nutrients: toRows(day.totals, ref, day.itemCount > 0),
  }));

  const filled = perDay.filter((d) => d.itemCount > 0);
  const averageTotals: Micros = {};
  for (const day of filled) addMicros(averageTotals, day.totals);
  for (const key of Object.keys(averageTotals) as MicroNutrientKey[]) {
    averageTotals[key] = (averageTotals[key] ?? 0) / Math.max(1, filled.length);
  }

  return {
    dietPlanId: plan.id,
    reference,
    days,
    average: toRows(averageTotals, ref, filled.length > 0),
  };
}
