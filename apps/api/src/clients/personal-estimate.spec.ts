import type { ActivityLevel, Gender, Goal } from "@fit-sihirbaz/shared";
import { computePersonalEstimate, type EstimateInput } from "./personal-estimate";

const NOW = new Date("2026-12-03T12:00:00Z");

function input(overrides: Partial<EstimateInput> = {}): EstimateInput {
  return {
    birthDate: new Date("1996-06-15"), // 30 yaş
    gender: "FEMALE",
    heightCm: 165,
    weightKg: 70,
    weightSource: "PROFILE",
    weightDate: null,
    activityLevel: "MODERATE",
    goal: "WEIGHT_LOSS",
    targetWeightKg: 60,
    hasMedicalNotes: false,
    dietitianPlanCalories: null,
    now: NOW,
    ...overrides,
  };
}

describe("computePersonalEstimate", () => {
  describe("yeterli veri yoksa", () => {
    it("eksik zorunlu alanları listeler ve hesap yapmaz", () => {
      const result = computePersonalEstimate(input({ birthDate: null, heightCm: null }));
      expect(result.ready).toBe(false);
      expect(result.missing).toEqual(["birthDate", "heightCm"]);
      expect(result.energy).toBeNull();
      expect(result.macros).toBeNull();
    });

    it("kilo yoksa weightKg eksik sayılır", () => {
      expect(computePersonalEstimate(input({ weightKg: null })).missing).toEqual(["weightKg"]);
    });

    it("gerçek dışı değerleri nedeniyle reddeder", () => {
      expect(computePersonalEstimate(input({ birthDate: new Date("1900-01-01") })).invalidReason).toMatch(/Doğum tarihiniz/);
      expect(computePersonalEstimate(input({ birthDate: new Date("2024-01-01") })).invalidReason).toMatch(/Doğum tarihiniz/);
      expect(computePersonalEstimate(input({ heightCm: 50 })).invalidReason).toMatch(/Boyunuz/);
      expect(computePersonalEstimate(input({ weightKg: 5 })).invalidReason).toMatch(/Kilonuz/);
    });

    it("hazır olmayan sonuçta da diyetisyen planının kalorisini taşır", () => {
      expect(computePersonalEstimate(input({ weightKg: null, dietitianPlanCalories: 1600 })).dietitianPlanCalories).toBe(1600);
    });
  });

  describe("kilo verme hedefi (kadın, 30 yaş, 165 cm, 70 kg, orta aktif)", () => {
    const result = computePersonalEstimate(input());

    it("BMR ve TDEE'yi Mifflin-St Jeor ile hesaplar", () => {
      expect(result.ready).toBe(true);
      expect(result.inputs?.ageYears).toBe(30);
      // 10*70 + 6.25*165 - 5*30 - 161 = 1420.25; × 1.55 = 2201.39
      expect(result.energy?.bmr).toBe(1420);
      expect(result.energy?.tdee).toBe(2201);
    });

    it("%15 kalori açığı uygular ve 10'a yuvarlar", () => {
      expect(result.energy?.targetCalories).toBe(1870);
      expect(result.energy?.adjustmentPct).toBe(-15);
      expect(result.energy?.calorieMin).toBe(1780);
      expect(result.energy?.calorieMax).toBe(1960);
    });

    it("BMI, sağlıklı kilo aralığı ve hedefe süre hesaplar", () => {
      expect(result.body?.bmi).toBe(25.7);
      expect(result.body?.bmiCategory).toBe("OVERWEIGHT");
      expect(result.body?.healthyWeightMinKg).toBe(50.4);
      expect(result.body?.healthyWeightMaxKg).toBe(67.8);
      expect(result.body?.weeklyChangeKg).toBe(-0.3);
      expect(result.body?.weeksToGoal).toBe(34); // 10 kg / 0.30 kg
    });

    it("makroları protein 1.4 g/kg, yağ %28, kalan karbonhidrat olarak verir", () => {
      expect(result.macros).toEqual({
        proteinG: 98,
        carbsG: 239,
        fatG: 58,
        proteinPct: 21,
        carbsPct: 51,
        fatPct: 28,
        fiberG: 26,
      });
    });

    it("su, üst sınırlar ve öğün dağılımını verir", () => {
      // EFSA yeterli alım (kadın 2,0 L toplam) × %80 içecek payı
      expect(result.water).toEqual({ ml: 1600, glasses: 8 });
      expect(result.limits).toEqual({ sodiumMgMax: 2000, addedSugarGMax: 47, saturatedFatGMax: 21 });
      expect(result.meals).toEqual([
        { mealType: "BREAKFAST", calories: 470 },
        { mealType: "LUNCH", calories: 560 },
        { mealType: "SNACK", calories: 280 },
        { mealType: "DINNER", calories: 560 },
      ]);
    });

    it("varsayım yapılmadıysa uyarı/varsayım listesi boştur", () => {
      expect(result.assumptions).toEqual([]);
      expect(result.warnings).toEqual([]);
    });
  });

  describe("kilo koruma (erkek, 40 yaş, 180 cm, 85 kg, hafif aktif)", () => {
    const result = computePersonalEstimate(
      input({
        birthDate: new Date("1986-03-10"),
        gender: "MALE",
        heightCm: 180,
        weightKg: 85,
        activityLevel: "LIGHT",
        goal: "MAINTENANCE",
        targetWeightKg: null,
      }),
    );

    it("hedef kalori TDEE'ye eşittir", () => {
      expect(result.energy?.bmr).toBe(1780); // 850 + 1125 - 200 + 5
      expect(result.energy?.tdee).toBe(2448);
      expect(result.energy?.targetCalories).toBe(2450);
      expect(result.body?.weeklyChangeKg).toBeNull();
      expect(result.body?.weeksToGoal).toBeNull();
      expect(result.macros?.proteinG).toBe(85); // 1.0 g/kg
    });
  });

  describe("hedefe göre ayarlama", () => {
    it("kilo alma: %10 fazla (en çok 500 kcal)", () => {
      const result = computePersonalEstimate(input({ goal: "WEIGHT_GAIN", targetWeightKg: 75 }));
      // tdee 2201.39 → +220.1 = 2421.5 → 2420
      expect(result.energy?.targetCalories).toBe(2420);
      expect(result.macros?.proteinG).toBe(84); // 1.2 g/kg
      expect(result.body?.weeklyChangeKg).toBe(0.2);
      expect(result.body?.weeksToGoal).toBe(25); // 5 kg / 0.2 kg
    });

    it("kas kazanımı: %8 fazla ve 1.8 g/kg protein", () => {
      const result = computePersonalEstimate(input({ goal: "MUSCLE_GAIN", targetWeightKg: null }));
      expect(result.energy?.targetCalories).toBe(2380); // 2201.39 + 176.1
      expect(result.macros?.proteinG).toBe(126);
    });

    it("tıbbi hedefte ayarlama yapmaz ve uyarır", () => {
      const result = computePersonalEstimate(input({ goal: "MEDICAL", targetWeightKg: null }));
      expect(result.energy?.targetCalories).toBe(2200);
      expect(result.warnings.join(" ")).toMatch(/diyetisyeniniz belirler/);
    });

    it("açık büyük olsa bile en çok 750 kcal olur", () => {
      const result = computePersonalEstimate(
        input({ gender: "MALE", heightCm: 195, weightKg: 140, activityLevel: "VERY_ACTIVE", birthDate: new Date("2001-01-01") }),
      );
      expect((result.energy?.tdee ?? 0) - (result.energy?.targetCalories ?? 0)).toBeLessThanOrEqual(755);
    });
  });

  describe("güvenlik sınırları", () => {
    it("zayıf BMI'da kilo verme hedefi için açık uygulamaz", () => {
      const result = computePersonalEstimate(input({ weightKg: 50, heightCm: 170, targetWeightKg: 45 }));
      expect(result.body?.bmiCategory).toBe("UNDERWEIGHT");
      expect(result.energy?.targetCalories).toBe(Math.round((result.energy?.tdee ?? 0) / 10) * 10);
      expect(result.warnings.join(" ")).toMatch(/zayıf aralıkta/);
    });

    it("kalori alt sınırının altına inmez ve uyarır", () => {
      const result = computePersonalEstimate(
        input({ birthDate: new Date("1986-01-01"), heightCm: 150, weightKg: 45, activityLevel: "SEDENTARY", targetWeightKg: null }),
      );
      expect(result.body?.bmiCategory).toBe("NORMAL");
      expect(result.energy?.targetCalories).toBe(1200);
      expect(result.warnings.join(" ")).toMatch(/alt kalori sınırına/);
    });

    it("18 yaş altında açık/fazla uygulamaz, BMI sınıflamaz ve uyarır", () => {
      const result = computePersonalEstimate(input({ birthDate: new Date("2011-05-01") }));
      expect(result.inputs?.ageYears).toBe(15);
      expect(result.energy?.adjustmentPct).toBe(0);
      expect(result.body?.bmiCategory).toBeNull();
      expect(result.body?.healthyWeightMinKg).toBeNull();
      expect(result.warnings.join(" ")).toMatch(/18 yaş altında/);
    });

    it("sağlık notu varsa diyetisyenle doğrulamayı hatırlatır", () => {
      expect(computePersonalEstimate(input({ hasMedicalNotes: true })).warnings.join(" ")).toMatch(/sağlık notu/);
    });

    it("hedef kilo seçilen hedefle ters yöndeyse uyarır ve süre vermez", () => {
      const result = computePersonalEstimate(input({ targetWeightKg: 80 }));
      expect(result.body?.weeksToGoal).toBeNull();
      expect(result.warnings.join(" ")).toMatch(/uyuşmuyor/);
    });

    it("2 yıldan uzun süren hedefi uyarı olarak bildirir", () => {
      const result = computePersonalEstimate(input({ targetWeightKg: 30 }));
      expect(result.body?.weeksToGoal).toBeNull();
      expect(result.warnings.join(" ")).toMatch(/2 yıldan uzun/);
      expect(result.warnings.join(" ")).toMatch(/zayıf BMI/);
    });
  });

  describe("eksik opsiyonel alanlar", () => {
    it("cinsiyet, aktivite ve hedef yoksa varsayım yapar ve gerekçesini yazar", () => {
      const result = computePersonalEstimate(input({ gender: null, activityLevel: null, goal: null, targetWeightKg: null }));
      expect(result.ready).toBe(true);
      expect(result.assumptions).toHaveLength(3);
      expect(result.inputs).toMatchObject({ gender: "OTHER", activityLevel: "LIGHT", goal: "MAINTENANCE" });
      // 10*70 + 6.25*165 - 5*30 - 78 = 1503.25 → ×1.375 = 2067
      expect(result.energy?.bmr).toBe(1503);
      expect(result.energy?.tdee).toBe(2067);
    });
  });

  describe("yaş hesabı", () => {
    it("doğum günü henüz gelmediyse bir yaş eksik sayar", () => {
      expect(computePersonalEstimate(input({ birthDate: new Date("1996-12-31") })).inputs?.ageYears).toBe(29);
      expect(computePersonalEstimate(input({ birthDate: new Date("1996-12-03") })).inputs?.ageYears).toBe(30);
    });
  });

  describe("obez BMI'da protein referans kilosu", () => {
    it("gerçek kilo yerine düzeltilmiş kiloyu kullanır", () => {
      const result = computePersonalEstimate(
        input({ gender: "MALE", heightCm: 170, weightKg: 120, activityLevel: "SEDENTARY", goal: "MAINTENANCE", targetWeightKg: null }),
      );
      expect(result.body?.bmiCategory).toBe("OBESE");
      // 72.25 + 0.25*(120-72.25) = 84.19 → 1.0 g/kg
      expect(result.macros?.proteinG).toBe(84);
    });
  });

  describe("su (EFSA yeterli alım)", () => {
    it("cinsiyete göre toplam suyun içecek payını verir; kiloya bağlı değildir", () => {
      expect(computePersonalEstimate(input({ gender: "MALE" })).water?.ml).toBe(2000);
      expect(computePersonalEstimate(input({ gender: "FEMALE" })).water?.ml).toBe(1600);
      expect(computePersonalEstimate(input({ gender: "OTHER" })).water?.ml).toBe(1800);
      expect(computePersonalEstimate(input({ gender: "FEMALE", weightKg: 120 })).water?.ml).toBe(1600);
    });
  });

  describe("desteklenen yaş", () => {
    it("14 yaşın altını hesaplamaz", () => {
      const result = computePersonalEstimate(input({ birthDate: new Date("2016-01-01") }));
      expect(result.ready).toBe(false);
      expect(result.invalidReason).toMatch(/14-100/);
    });
  });

  describe("hedef önerisi (kilo vermeli mi, almalı mı?)", () => {
    const advice = (overrides: Partial<EstimateInput>) => computePersonalEstimate(input(overrides)).goalAdvice;

    it("fazla kilolu: kilo verme önerir, gerekçede sayıları gösterir", () => {
      const result = advice({}); // BMI 25,7 — sağlıklı üst sınır 67,8 kg
      expect(result?.suggestedGoal).toBe("WEIGHT_LOSS");
      expect(result?.reason).toMatch(/25,7/);
      expect(result?.reason).toMatch(/fazla kilolu/);
      expect(result?.reason).toMatch(/2,2 kg üstündesiniz/);
      expect(result?.reason).toMatch(/kas kütlesini ayırt etmez/);
    });

    it("normal: korumayı önerir", () => {
      const result = advice({ weightKg: 55 });
      expect(result?.suggestedGoal).toBe("MAINTENANCE");
      expect(result?.reason).toMatch(/normal/);
    });

    it("zayıf: kilo almayı önerir", () => {
      const result = advice({ weightKg: 50, heightCm: 170 });
      expect(result?.suggestedGoal).toBe("WEIGHT_GAIN");
      expect(result?.reason).toMatch(/alt sınırı/);
    });

    it("obez: kilo vermeyi önerir ve diyetisyen eşliğini vurgular", () => {
      const result = advice({ weightKg: 120, heightCm: 170 });
      expect(result?.suggestedGoal).toBe("WEIGHT_LOSS");
      expect(result?.reason).toMatch(/diyetisyen eşliğinde/);
    });

    it("18 yaş altında öneri yapmaz", () => {
      const result = advice({ birthDate: new Date("2011-05-01") });
      expect(result?.suggestedGoal).toBeNull();
      expect(result?.reason).toMatch(/diyetisyen/);
    });

    it("normal BMI'da kilo verme seçilirse uyarır; fazla kilolu biri kilo almak isterse uyarır", () => {
      const loss = computePersonalEstimate(input({ weightKg: 55, targetWeightKg: null }));
      expect(loss.warnings.join(" ")).toMatch(/kilo vermek gerekmeyebilir/);
      const gain = computePersonalEstimate(input({ goal: "WEIGHT_GAIN", targetWeightKg: null }));
      expect(gain.warnings.join(" ")).toMatch(/kilo alma hedefini diyetisyeninizle/);
    });
  });

  describe("hedef önizlemeleri", () => {
    it("her seçenek için hedef kalori ve haftalık değişimi verir", () => {
      const previews = computePersonalEstimate(input()).goalPreviews;
      expect(previews.map((p) => p.goal)).toEqual(["WEIGHT_LOSS", "MAINTENANCE", "WEIGHT_GAIN", "MUSCLE_GAIN"]);
      expect(previews.map((p) => p.targetCalories)).toEqual([1870, 2200, 2420, 2380]);
      expect(previews.find((p) => p.goal === "WEIGHT_LOSS")?.weeklyChangeKg).toBe(-0.3);
      expect(previews.find((p) => p.goal === "MAINTENANCE")?.weeklyChangeKg).toBeNull();
    });

    it("hesap yapılamıyorsa veya 18 yaş altındaysa önizleme vermez", () => {
      expect(computePersonalEstimate(input({ weightKg: null })).goalPreviews).toEqual([]);
      expect(computePersonalEstimate(input({ birthDate: new Date("2011-05-01") })).goalPreviews).toEqual([]);
    });
  });

  describe("hesap adımları ve kanıt düzeyi", () => {
    const result = computePersonalEstimate(input());
    const step = (key: string) => result.steps.find((s) => s.key === key);

    it("kişinin kendi sayılarıyla işlemi gösterir", () => {
      expect(step("bmr")?.formula).toBe("10 × 70 + 6,25 × 165 − 5 × 30 − 161 = 1420 kcal");
      expect(step("tdee")?.formula).toBe("1420 × 1,55 (orta aktif) = 2201 kcal");
      expect(step("target")?.formula).toMatch(/%15 \(330 kcal\)/);
      expect(step("target")?.formula).toMatch(/1870 kcal/);
      expect(step("protein")?.formula).toBe("70 kg × 1,4 g/kg = 98 g");
      expect(step("fiber")?.formula).toBe("14 g × 1,87 = 26 g");
      expect(step("bmi")?.formula).toMatch(/70 ÷ \(1,65\)² = 25,7 → fazla kilolu/);
      expect(step("timeline")?.formula).toMatch(/−0,3 kg\/hafta.*10 kg ÷ 0,3 ≈ 34 hafta/);
    });

    it("kanıt düzeylerini dürüstçe ayırır: doğrulanmış / kılavuz / pratik kural", () => {
      expect(step("bmr")?.evidence).toBe("VALIDATED");
      expect(step("tdee")?.evidence).toBe("RULE_OF_THUMB");
      expect(step("target")?.evidence).toBe("RULE_OF_THUMB");
      expect(step("timeline")?.evidence).toBe("RULE_OF_THUMB");
      for (const key of ["protein", "fat_carbs", "fiber", "water", "limits", "bmi"]) {
        expect(step(key)?.evidence).toBe("GUIDELINE");
      }
    });

    it("sınırlılıkları açıkça yazar", () => {
      expect(step("bmr")?.basis).toMatch(/Frankenfield 2005/);
      expect(step("bmr")?.basis).toMatch(/obezlerde doğruluğu daha düşüktür/);
      expect(step("timeline")?.basis).toMatch(/Hall/);
      expect(step("timeline")?.basis).toMatch(/daha uzun/);
      expect(step("water")?.basis).toMatch(/EFSA/);
    });

    it("hedef kilo yoksa süre adımı eklenmez; hesap yapılamıyorsa adım yoktur", () => {
      expect(computePersonalEstimate(input({ goal: "MAINTENANCE", targetWeightKg: null })).steps.some((s) => s.key === "timeline")).toBe(false);
      expect(computePersonalEstimate(input({ weightKg: null })).steps).toEqual([]);
    });
  });

  describe("tüm kombinasyonlarda tutarlılık", () => {
    const genders: Array<Gender | null> = ["MALE", "FEMALE", "OTHER", null];
    const activities: Array<ActivityLevel | null> = ["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE", null];
    const goals: Array<Goal | null> = ["WEIGHT_LOSS", "WEIGHT_GAIN", "MAINTENANCE", "MUSCLE_GAIN", "MEDICAL", null];
    const bodies = [
      { heightCm: 150, weightKg: 45 },
      { heightCm: 165, weightKg: 70 },
      { heightCm: 180, weightKg: 95 },
      { heightCm: 170, weightKg: 130 },
    ];

    it("karbonhidrat tabanı korunur, makro enerjisi hedefle uyumlu, değerler sonlu", () => {
      for (const gender of genders) {
        for (const activityLevel of activities) {
          for (const goal of goals) {
            for (const body of bodies) {
              for (const birthYear of [1961, 1986, 2000]) {
                const result = computePersonalEstimate(
                  input({ gender, activityLevel, goal, targetWeightKg: null, birthDate: new Date(`${birthYear}-01-01`), ...body }),
                );
                const label = JSON.stringify({ gender, activityLevel, goal, birthYear, ...body });
                expect(result.ready).toBe(true);
                const { energy, macros, water } = result;
                expect(energy && macros && water).toBeTruthy();
                expect(Number.isFinite(energy!.targetCalories)).toBe(true);
                expect(macros!.carbsG).toBeGreaterThanOrEqual(130);
                const macroKcal = macros!.proteinG * 4 + macros!.carbsG * 4 + macros!.fatG * 9;
                // yuvarlama ve karbonhidrat tabanı için %6 tolerans
                expect(Math.abs(macroKcal - energy!.targetCalories) / energy!.targetCalories).toBeLessThan(0.06);
                expect(water!.ml).toBeGreaterThanOrEqual(1500);
                expect(water!.ml).toBeLessThanOrEqual(4500);
                if (!label) throw new Error("unreachable");
              }
            }
          }
        }
      }
    });
  });
});
