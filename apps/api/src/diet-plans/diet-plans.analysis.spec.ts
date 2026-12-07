import { buildPlanAnalysis, dailyReference, statusOf } from "./diet-plans.analysis";
import type { DietPlanWithHierarchy } from "./diet-plans.mapper";

const apple = {
  id: "food-apple",
  name: "Elma",
  servingGramWeight: "182",
  nutrientData: {
    calories: "52",
    protein: "0.3",
    carbs: "13.8",
    fat: "0.2",
    vitamins: { "C Vitamini (mg)": 4.6, "A Vitamini (µg RAE)": 3 },
    minerals: { "Potasyum (mg)": 107, "Sodyum (mg)": 1 },
  },
};
const noData = { id: "food-x", name: "Veri yok", servingGramWeight: null, nutrientData: { calories: "10", protein: "0", carbs: "0", fat: "0", vitamins: null, minerals: null } };

function plan(days: Array<{ dayNumber: number; items: Array<Record<string, unknown>> }>): DietPlanWithHierarchy {
  return {
    id: "plan-1",
    days: days.map((d, i) => ({
      id: `day-${i}`,
      dayNumber: d.dayNumber,
      meals: [{ id: `meal-${i}`, mealType: "BREAKFAST", plannedTime: null, note: null, items: d.items }],
    })),
  } as unknown as DietPlanWithHierarchy;
}

const item = (food: unknown, quantity: number, unit = "GRAM", extra: Record<string, unknown> = {}) => ({
  id: Math.random().toString(),
  quantity: String(quantity),
  unit,
  foodItem: food,
  recipe: null,
  ...extra,
});

const ref = { gender: "FEMALE" as const, ageYears: 30, source: "DEFAULT" as const };
const row = (analysis: ReturnType<typeof buildPlanAnalysis>, key: string, day = 0) => analysis.days[day].nutrients.find((n) => n.key === key)!;

describe("dailyReference (IOM/NASEM DRI)", () => {
  it("yetişkin kadın ve erkek için bilinen RDA/AI değerlerini verir", () => {
    const f = dailyReference("FEMALE", 30);
    expect(f).toMatchObject({ vitA: 700, vitC: 75, vitD: 15, vitK: 90, iron: 18, calcium: 1000, magnesium: 310, zinc: 8, potassium: 2600, sodium: 2000 });
    const m = dailyReference("MALE", 30);
    expect(m).toMatchObject({ vitA: 900, vitC: 90, vitK: 120, iron: 8, magnesium: 400, zinc: 11, potassium: 3400 });
  });

  it("yaş bantlarında değişir: menopoz sonrası demir düşer, kalsiyum artar; ergende kalsiyum 1300", () => {
    expect(dailyReference("FEMALE", 51)).toMatchObject({ iron: 8, calcium: 1200, vitB6: 1.5 });
    expect(dailyReference("FEMALE", 16)).toMatchObject({ iron: 15, calcium: 1300, vitC: 65 });
    expect(dailyReference("MALE", 75)).toMatchObject({ vitD: 20, calcium: 1200, vitB6: 1.7 });
  });
});

describe("statusOf", () => {
  it("alt hedefte yüzdeye göre, sodyumda üst sınıra göre durum verir", () => {
    expect(statusOf("MIN", 50, true)).toBe("LOW");
    expect(statusOf("MIN", 67, true)).toBe("BORDERLINE");
    expect(statusOf("MIN", 99, true)).toBe("BORDERLINE");
    expect(statusOf("MIN", 100, true)).toBe("OK");
    expect(statusOf("MAX", 100, true)).toBe("OK");
    expect(statusOf("MAX", 101, true)).toBe("HIGH");
    expect(statusOf("MIN", 0, false)).toBe("NO_DATA");
  });
});

describe("buildPlanAnalysis", () => {
  it("gram miktarına göre mikro besinleri toplar ve referansla karşılaştırır", () => {
    const result = buildPlanAnalysis(plan([{ dayNumber: 1, items: [item(apple, 200)] }]), ref);
    // 200 g elma: C 9,2 mg → %12 (75 mg)
    expect(row(result, "vitC")).toMatchObject({ amount: 9.2, reference: 75, percent: 12, status: "LOW", kind: "MIN", unit: "mg" });
    expect(row(result, "potassium").amount).toBe(214);
    expect(row(result, "sodium")).toMatchObject({ amount: 2, kind: "MAX", status: "OK" });
    expect(result.days[0]).toMatchObject({ itemCount: 1, coveredItemCount: 1 });
  });

  it("adet/porsiyon için porsiyon gramını kullanır", () => {
    const result = buildPlanAnalysis(plan([{ dayNumber: 1, items: [item(apple, 2, "PIECE")] }]), ref);
    expect(row(result, "vitC").amount).toBe(16.7); // 364 g × 4,6/100
  });

  it("mikro besin verisi olmayan kalemi kapsama dışı sayar", () => {
    const result = buildPlanAnalysis(plan([{ dayNumber: 1, items: [item(apple, 100), item(noData, 100)] }]), ref);
    expect(result.days[0]).toMatchObject({ itemCount: 2, coveredItemCount: 1 });
  });

  it("boş günü VERİ YOK işaretler ve ortalamaya katmaz", () => {
    const result = buildPlanAnalysis(
      plan([
        { dayNumber: 1, items: [item(apple, 100)] },
        { dayNumber: 2, items: [] },
        { dayNumber: 3, items: [item(apple, 300)] },
      ]),
      ref,
    );
    expect(row(result, "vitC", 1).status).toBe("NO_DATA");
    // ortalama: (4,6 + 13,8) / 2 gün = 9,2
    expect(result.average.find((n) => n.key === "vitC")!.amount).toBe(9.2);
  });

  it("tarifi malzemelerine açar ve porsiyon sayısına böler", () => {
    const recipe = {
      id: "r1",
      servings: 2,
      ingredients: [{ quantity: "400", unit: "GRAM", foodItem: apple }],
    };
    const result = buildPlanAnalysis(plan([{ dayNumber: 1, items: [item(null, 1, "PORTION", { foodItem: null, recipe })] }]), ref);
    // 400 g elma = 18,4 mg C; 2 porsiyon → porsiyon başına 9,2 mg
    expect(row(result, "vitC").amount).toBe(9.2);
    expect(result.days[0].coveredItemCount).toBe(1);
  });
});
