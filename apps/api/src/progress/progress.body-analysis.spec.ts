import { analyzeBody, type ProgressPoint } from "./progress.body-analysis";

const log = (logDate: string, weightKg: number | null, extra: Partial<ProgressPoint> = {}): ProgressPoint => ({
  logDate,
  weightKg,
  bodyFatPercent: null,
  waistCm: null,
  hipCm: null,
  ...extra,
});

describe("analyzeBody", () => {
  it("boy, cinsiyet ya da kilo eksikse hazır değildir ve nelerin eksik olduğunu söyler", () => {
    const result = analyzeBody({ gender: null, ageYears: 30, heightCm: null, logs: [] });
    expect(result.ready).toBe(false);
    expect(result.missing).toEqual(["heightCm", "gender", "weightKg"]);
    expect(result.bmi).toBeNull();
  });

  it("BKİ ve DSÖ sınıfını hesaplar", () => {
    const result = analyzeBody({ gender: "MALE", ageYears: 30, heightCm: 180, logs: [log("2026-12-01", 81)] });
    expect(result.bmi).toBe(25);
    expect(result.bmiCategory).toBe("OVERWEIGHT");
    expect(analyzeBody({ gender: "FEMALE", ageYears: 30, heightCm: 165, logs: [log("2026-12-01", 55)] }).bmiCategory).toBe("NORMAL");
    expect(analyzeBody({ gender: "FEMALE", ageYears: 30, heightCm: 165, logs: [log("2026-12-01", 46)] }).bmiCategory).toBe("UNDERWEIGHT");
  });

  it("18 yaş altında BKİ ve bel riski sınıfı vermez", () => {
    const result = analyzeBody({ gender: "MALE", ageYears: 15, heightCm: 170, logs: [log("2026-12-01", 80, { waistCm: 100, bodyFatPercent: 30 })] });
    expect(result.bmi).toBe(27.7);
    expect(result.bmiCategory).toBeNull();
    expect(result.waistRisk).toBeNull();
    expect(result.bodyFatCategory).toBeNull();
  });

  it("bel çevresi, bel/kalça ve bel/boy risklerini cinsiyete göre sınıflar", () => {
    const man = analyzeBody({ gender: "MALE", ageYears: 40, heightCm: 180, logs: [log("2026-12-01", 90, { waistCm: 102, hipCm: 100 })] });
    expect(man.waistRisk).toBe("HIGH");
    expect(man.waistHipRatio).toBe(1.02);
    expect(man.waistHipRisk).toBe("HIGH");
    expect(man.waistToHeightRatio).toBe(0.57);
    expect(man.waistToHeightRisk).toBe("INCREASED");

    const woman = analyzeBody({ gender: "FEMALE", ageYears: 40, heightCm: 165, logs: [log("2026-12-01", 60, { waistCm: 78, hipCm: 100 })] });
    expect(woman.waistRisk).toBe("NORMAL");
    expect(woman.waistHipRatio).toBe(0.78);
    expect(woman.waistHipRisk).toBe("NORMAL");
    expect(woman.waistToHeightRisk).toBe("NORMAL");
  });

  it("yağ oranı kategorisini (ACE) cinsiyete göre verir ve yağ/yağsız kütleyi hesaplar", () => {
    const man = analyzeBody({ gender: "MALE", ageYears: 30, heightCm: 180, logs: [log("2026-12-01", 80, { bodyFatPercent: 20 })] });
    expect(man.bodyFatCategory).toBe("AVERAGE");
    expect(man.fatMassKg).toBe(16);
    expect(man.leanMassKg).toBe(64);
    const woman = analyzeBody({ gender: "FEMALE", ageYears: 30, heightCm: 165, logs: [log("2026-12-01", 60, { bodyFatPercent: 20 })] });
    expect(woman.bodyFatCategory).toBe("ATHLETE");
  });

  it("her ölçüm için en son dolu değeri alır ve ilk-son farkını hesaplar", () => {
    const result = analyzeBody({
      gender: "FEMALE",
      ageYears: 30,
      heightCm: 165,
      logs: [
        log("2026-11-01", 70, { waistCm: 90, bodyFatPercent: 34 }),
        log("2026-11-15", 68),
        log("2026-12-01", 66, { waistCm: 84 }),
      ],
    });
    expect(result.weight).toEqual({ value: 66, date: "2026-12-01" });
    expect(result.waist).toEqual({ value: 84, date: "2026-12-01" });
    expect(result.bodyFat).toEqual({ value: 34, date: "2026-11-01" });
    expect(result.changes).toEqual({ fromDate: "2026-11-01", weightKg: -4, waistCm: -6, bodyFatPercent: null });
    expect(result.measurementCount).toBe(3);
  });
});
