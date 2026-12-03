import type {
  ActivityLevel,
  BmiCategory,
  Gender,
  Goal,
  PersonalEstimate,
  PersonalEstimateField,
  WeightSource,
} from "@fit-sihirbaz/shared";

// Danışana özel tahmini günlük değerler. Veritabanından bağımsız saf bir fonksiyondur (test edilebilir).
// Yöntemler:
//  - BMR: Mifflin-St Jeor (1990)            - TDEE: BMR × aktivite katsayısı (Harris-Benedict/FAO katsayıları)
//  - Hedefe göre ayarlama: kalori açığı/fazlası (7700 kcal ≈ 1 kg)
//  - BMI sınıfları: WHO (yetişkin)          - Lif: IOM 14 g / 1000 kcal
//  - Sodyum < 2000 mg, eklenmiş şeker < %10 enerji, doymuş yağ < %10 enerji: WHO
// UYARI: Bu bir klinik karar değildir; diyetisyenin planı her zaman önceliklidir.

export interface EstimateInput {
  birthDate: Date | null;
  gender: Gender | null;
  heightCm: number | null;
  weightKg: number | null;
  weightSource: WeightSource;
  weightDate: Date | null;
  activityLevel: ActivityLevel | null;
  goal: Goal | null;
  targetWeightKg: number | null;
  hasMedicalNotes: boolean;
  dietitianPlanCalories: number | null;
  now: Date;
}

const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
  VERY_ACTIVE: 1.9,
};

const KCAL_PER_KG = 7700;
const MIN_AGE = 10;
const MAX_AGE = 100;
const ADULT_AGE = 18;
const MAX_WEEKS_TO_GOAL = 104;
const MIN_CARBS_G = 130; // RDA: beynin minimum glikoz ihtiyacı

const round = (value: number, step = 1) => Math.round(value / step) * step;
const round1 = (value: number) => Math.round(value * 10) / 10;
const round2 = (value: number) => Math.round(value * 100) / 100;

function ageInYears(birthDate: Date, now: Date): number {
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const hadBirthday =
    now.getUTCMonth() > birthDate.getUTCMonth() ||
    (now.getUTCMonth() === birthDate.getUTCMonth() && now.getUTCDate() >= birthDate.getUTCDate());
  if (!hadBirthday) age -= 1;
  return age;
}

function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return "UNDERWEIGHT";
  if (bmi < 25) return "NORMAL";
  if (bmi < 30) return "OVERWEIGHT";
  return "OBESE";
}

function notReady(input: EstimateInput, missing: PersonalEstimateField[], invalidReason: string | null): PersonalEstimate {
  return {
    ready: false,
    missing,
    invalidReason,
    assumptions: [],
    warnings: [],
    inputs: null,
    energy: null,
    body: null,
    macros: null,
    water: null,
    limits: null,
    meals: [],
    dietitianPlanCalories: input.dietitianPlanCalories,
  };
}

export function computePersonalEstimate(input: EstimateInput): PersonalEstimate {
  // 1) Zorunlu veriler: yaş, boy, kilo.
  const missing: PersonalEstimateField[] = [];
  if (!input.birthDate) missing.push("birthDate");
  if (input.heightCm === null) missing.push("heightCm");
  if (input.weightKg === null) missing.push("weightKg");
  if (missing.length > 0 || !input.birthDate || input.heightCm === null || input.weightKg === null) {
    return notReady(input, missing, null);
  }

  const ageYears = ageInYears(input.birthDate, input.now);
  if (ageYears < MIN_AGE || ageYears > MAX_AGE) {
    return notReady(input, [], `Doğum tarihiniz geçerli görünmüyor (${MIN_AGE}-${MAX_AGE} yaş arası desteklenir).`);
  }
  if (input.heightCm < 100 || input.heightCm > 250) {
    return notReady(input, [], "Boyunuz geçerli görünmüyor (100-250 cm arası desteklenir).");
  }
  if (input.weightKg < 25 || input.weightKg > 400) {
    return notReady(input, [], "Kilonuz geçerli görünmüyor (25-400 kg arası desteklenir).");
  }

  const assumptions: string[] = [];
  const warnings: string[] = [];

  // 2) Opsiyonel veriler: eksikse varsayılan ve gerekçesi gösterilir.
  const gender: Gender = input.gender ?? "OTHER";
  if (input.gender === null) {
    assumptions.push("Cinsiyet belirtilmediği için erkek ve kadın formüllerinin ortalaması kullanıldı.");
  }
  const activityLevel: ActivityLevel = input.activityLevel ?? "LIGHT";
  if (input.activityLevel === null) {
    assumptions.push("Aktivite düzeyi belirtilmediği için hafif aktif (haftada 1-3 gün egzersiz) varsayıldı.");
  }
  const goal: Goal = input.goal ?? "MAINTENANCE";
  if (input.goal === null) {
    assumptions.push("Hedef belirtilmediği için kilo koruma varsayıldı.");
  }

  const heightM = input.heightCm / 100;
  const weightKg = input.weightKg;
  const minor = ageYears < ADULT_AGE;
  const bmi = weightKg / (heightM * heightM);
  const category = minor ? null : bmiCategory(bmi);

  if (minor) {
    warnings.push(
      "18 yaş altında bu formüller yetersizdir: değerler yalnızca bilgi içindir, kalori açığı/fazlası uygulanmadı. Lütfen bir diyetisyene danışın.",
    );
  }
  if (input.hasMedicalNotes) {
    warnings.push("Profilinizde sağlık notu var; bu tahmini değerleri mutlaka diyetisyeninizle doğrulayın.");
  }

  // 3) Enerji: BMR → TDEE → hedefe göre ayarlama.
  const genderConstant = gender === "MALE" ? 5 : gender === "FEMALE" ? -161 : -78;
  const bmr = 10 * weightKg + 6.25 * input.heightCm - 5 * ageYears + genderConstant;
  const tdee = bmr * ACTIVITY_FACTORS[activityLevel];

  let target = tdee;
  if (!minor) {
    if (goal === "WEIGHT_LOSS") {
      if (category === "UNDERWEIGHT") {
        warnings.push(
          "Vücut kitle indeksiniz zayıf aralıkta; kilo verme hedefi için kalori açığı uygulanmadı. Diyetisyeninizle konuşun.",
        );
      } else {
        const deficit = Math.min(tdee * 0.15, 750);
        const floor = Math.min(Math.max(gender === "MALE" ? 1500 : 1200, bmr), tdee);
        target = Math.max(tdee - deficit, floor);
        if (target > tdee - deficit) {
          warnings.push(
            "Güvenli alt kalori sınırına ulaşıldı; daha hızlı kilo kaybı için diyetisyen gözetimi gerekir.",
          );
        }
      }
    } else if (goal === "WEIGHT_GAIN") {
      target = tdee + Math.min(tdee * 0.1, 500);
    } else if (goal === "MUSCLE_GAIN") {
      target = tdee + Math.min(tdee * 0.08, 400);
    } else if (goal === "MEDICAL") {
      warnings.push("Tıbbi hedefler için bu değerler yalnızca başlangıç içindir; hedefleri diyetisyeniniz belirler.");
    }
    if ((goal === "WEIGHT_GAIN" || goal === "MUSCLE_GAIN") && category === "OBESE") {
      warnings.push("Vücut kitle indeksiniz yüksek aralıkta; kilo alma hedefini diyetisyeninizle gözden geçirin.");
    }
    if (goal === "MAINTENANCE" && category === "UNDERWEIGHT") {
      warnings.push("Vücut kitle indeksiniz zayıf aralıkta; kilo almanız gerekebilir, diyetisyeninize danışın.");
    }
  }

  const targetCalories = round(target, 10);
  const energy = {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    targetCalories,
    calorieMin: round(targetCalories * 0.95, 10),
    calorieMax: round(targetCalories * 1.05, 10),
    // Kasıtlı ayarlama yüzdesi (10'a yuvarlamadan önceki hedefe göre); yuvarlama farkı buraya yansımaz.
    adjustmentPct: round1(((target - tdee) / tdee) * 100),
  };

  // 4) Vücut: BMI, sağlıklı kilo aralığı, hedef kiloya süre.
  let healthyWeightMinKg: number | null = null;
  let healthyWeightMaxKg: number | null = null;
  if (!minor) {
    healthyWeightMinKg = round1(18.5 * heightM * heightM);
    healthyWeightMaxKg = round1(24.9 * heightM * heightM);
  }

  let weeklyChangeKg: number | null = null;
  let weeksToGoal: number | null = null;
  const weeklyRaw = ((targetCalories - tdee) * 7) / KCAL_PER_KG;
  if (!minor && Math.abs(weeklyRaw) >= 0.05) {
    weeklyChangeKg = round2(weeklyRaw);
  }
  if (!minor && input.targetWeightKg !== null) {
    const diff = input.targetWeightKg - weightKg;
    const wantsLoss = goal === "WEIGHT_LOSS";
    const wantsGain = goal === "WEIGHT_GAIN" || goal === "MUSCLE_GAIN";
    if ((wantsLoss && diff >= 0) || (wantsGain && diff <= 0)) {
      warnings.push("Hedef kilonuz, seçtiğiniz hedefle uyuşmuyor (kilo verme/alma yönü ters).");
    } else if (weeklyChangeKg !== null && Math.sign(diff) === Math.sign(weeklyChangeKg) && diff !== 0) {
      const weeks = Math.ceil(Math.abs(diff) / Math.abs(weeklyChangeKg));
      if (weeks <= MAX_WEEKS_TO_GOAL) {
        weeksToGoal = weeks;
      } else {
        warnings.push("Bu hızla hedef kiloya ulaşmak 2 yıldan uzun sürer; hedefi diyetisyeninizle gözden geçirin.");
      }
    }
    const targetBmi = input.targetWeightKg / (heightM * heightM);
    if (targetBmi < 18.5) {
      warnings.push("Hedef kilonuz zayıf BMI aralığında; daha yüksek bir hedef önerilir.");
    }
  }

  // 5) Makrolar: protein (g/kg), yağ (%28), karbonhidrat (kalan, en az 130 g), lif (14 g/1000 kcal).
  const referenceWeight = !minor && bmi >= 30 ? 25 * heightM * heightM + 0.25 * (weightKg - 25 * heightM * heightM) : weightKg;
  let proteinPerKg = 1.0;
  if (!minor) {
    if (goal === "WEIGHT_LOSS") proteinPerKg = 1.4;
    else if (goal === "MUSCLE_GAIN") proteinPerKg = 1.8;
    else if (goal === "WEIGHT_GAIN") proteinPerKg = 1.2;
    else if (goal === "MEDICAL") proteinPerKg = 0.9;
    else proteinPerKg = activityLevel === "ACTIVE" || activityLevel === "VERY_ACTIVE" ? 1.2 : 1.0;
    if (ageYears >= 65) proteinPerKg = Math.max(proteinPerKg, 1.0);
  }

  const cal = targetCalories;
  let proteinG = Math.min(Math.round(referenceWeight * proteinPerKg), Math.floor((cal * 0.35) / 4));
  let fatG = Math.round((cal * 0.28) / 9);
  let carbsG = Math.round((cal - proteinG * 4 - fatG * 9) / 4);
  if (carbsG < MIN_CARBS_G) {
    // Düşük kalorilerde karbonhidrat tabanı korunur; yağdan (en az %20) ve gerekirse proteinden alınır.
    carbsG = MIN_CARBS_G;
    fatG = Math.max(Math.round((cal * 0.2) / 9), Math.round((cal - proteinG * 4 - carbsG * 4) / 9));
    proteinG = Math.max(0, Math.min(proteinG, Math.floor((cal - carbsG * 4 - fatG * 9) / 4)));
  }
  const pct = (grams: number, kcalPerG: number) => Math.round(((grams * kcalPerG) / cal) * 100);
  const macros = {
    proteinG,
    carbsG,
    fatG,
    proteinPct: pct(proteinG, 4),
    carbsPct: pct(carbsG, 4),
    fatPct: pct(fatG, 9),
    fiberG: Math.max(20, Math.round((14 * cal) / 1000)),
  };

  // 6) Su: 33 ml/kg (+500 ml çok aktifler için), 50 ml'ye yuvarlanır.
  const extraWater = activityLevel === "ACTIVE" || activityLevel === "VERY_ACTIVE" ? 500 : 0;
  const waterMl = Math.min(4500, Math.max(1500, round(33 * weightKg + extraWater, 50)));

  return {
    ready: true,
    missing: [],
    invalidReason: null,
    assumptions,
    warnings,
    inputs: {
      ageYears,
      gender,
      heightCm: input.heightCm,
      weightKg,
      weightSource: input.weightSource,
      weightDate: input.weightDate ? input.weightDate.toISOString().slice(0, 10) : null,
      activityLevel,
      goal,
      targetWeightKg: input.targetWeightKg,
    },
    energy,
    body: {
      bmi: round1(bmi),
      bmiCategory: category,
      healthyWeightMinKg,
      healthyWeightMaxKg,
      weeklyChangeKg,
      weeksToGoal,
    },
    macros,
    water: { ml: waterMl, glasses: Math.round(waterMl / 200) },
    limits: {
      sodiumMgMax: 2000,
      addedSugarGMax: Math.round((cal * 0.1) / 4),
      saturatedFatGMax: Math.round((cal * 0.1) / 9),
    },
    meals: [
      { mealType: "BREAKFAST", calories: round(cal * 0.25, 5) },
      { mealType: "LUNCH", calories: round(cal * 0.3, 5) },
      { mealType: "SNACK", calories: round(cal * 0.15, 5) },
      { mealType: "DINNER", calories: round(cal * 0.3, 5) },
    ],
    dietitianPlanCalories: input.dietitianPlanCalories,
  };
}
