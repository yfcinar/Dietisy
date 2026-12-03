import type {
  ActivityLevel,
  BmiCategory,
  EstimateStep,
  Gender,
  Goal,
  GoalAdvice,
  GoalPreview,
  PersonalEstimate,
  PersonalEstimateField,
  WeightSource,
} from "@fit-sihirbaz/shared";

// Danışana özel tahmini günlük değerler. Veritabanından bağımsız saf bir fonksiyondur (test edilebilir).
// Her hesap adımının kanıt düzeyi `steps` içinde açıkça belirtilir (kanıtlanmış / kılavuz / pratik kural).
// Yöntemler ve dayanakları:
//  - BMR: Mifflin-St Jeor (1990); ADA sistematik derlemesi (Frankenfield 2005) en sık doğru bulan denklem.
//  - TDEE: BMR × aktivite katsayısı (pratik kural).   - Kalori açığı/fazlası: pratik kural; 7700 kcal/kg statik kural.
//  - Protein: kilo verirken 1,2–1,6 g/kg (AJCN 2015 derlemesi), direnç antrenmanı için ~1,6 g/kg (Morton 2018).
//  - Yağ %20–35, karbonhidrat ≥130 g, lif 14 g/1000 kcal: IOM/NASEM DRI.   - Su: EFSA 2010 yeterli alım.
//  - Sodyum <2 g, serbest şeker <%10, doymuş yağ <%10 enerji: DSÖ.   - BMI sınıfları: DSÖ.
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

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  SEDENTARY: "hareketsiz",
  LIGHT: "hafif aktif",
  MODERATE: "orta aktif",
  ACTIVE: "aktif",
  VERY_ACTIVE: "çok aktif",
};

// EFSA (2010) toplam su yeterli alımı (içecek + yemek), litre. Yetişkin değerleri 14 yaştan itibaren geçerlidir.
const WATER_TOTAL_AI_L: Record<Gender, number> = { MALE: 2.5, FEMALE: 2.0, OTHER: 2.25 };
const WATER_FROM_DRINKS_SHARE = 0.8; // toplam suyun yaklaşık %20'si yemeklerden gelir

const KCAL_PER_KG = 7700;
const MIN_AGE = 14;
const MAX_AGE = 100;
const ADULT_AGE = 18;
const MAX_WEEKS_TO_GOAL = 104;
const MIN_CARBS_G = 130; // IOM RDA: beynin minimum glikoz ihtiyacı
const PREVIEW_GOALS: Goal[] = ["WEIGHT_LOSS", "MAINTENANCE", "WEIGHT_GAIN", "MUSCLE_GAIN"];

const round = (value: number, step = 1) => Math.round(value / step) * step;
const round1 = (value: number) => Math.round(value * 10) / 10;
const round2 = (value: number) => Math.round(value * 100) / 100;
// Türkçe ondalık gösterimi (virgül).
const f = (value: number) => String(value).replace(".", ",");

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

const BMI_CATEGORY_TEXT: Record<BmiCategory, string> = {
  UNDERWEIGHT: "zayıf",
  NORMAL: "normal",
  OVERWEIGHT: "fazla kilolu",
  OBESE: "obez",
};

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
    goalAdvice: null,
    goalPreviews: [],
    steps: [],
  };
}

// "Kilo vermeli miyim, almalı mıyım?" için BMI'ye dayalı, gerekçesi açık öneri.
function buildGoalAdvice(
  category: BmiCategory | null,
  bmi: number,
  weightKg: number,
  healthyMin: number | null,
  healthyMax: number | null,
): GoalAdvice {
  if (category === null || healthyMin === null || healthyMax === null) {
    return {
      suggestedGoal: null,
      reason: "18 yaş altında kilo hedefini yalnızca bir diyetisyen belirlemelidir; bu yüzden öneri yapılmadı.",
    };
  }
  const caveat = " (BMI kas kütlesini ayırt etmez; çok kaslıysanız sonuç yanıltıcı olabilir.)";
  if (category === "UNDERWEIGHT") {
    return {
      suggestedGoal: "WEIGHT_GAIN",
      reason: `BMI'niz ${f(bmi)} (zayıf). Sağlıklı aralığın alt sınırı ${f(healthyMin)} kg; şu an ${f(round1(healthyMin - weightKg))} kg altındasınız. Kilo almak uygun olabilir.${caveat}`,
    };
  }
  if (category === "NORMAL") {
    return {
      suggestedGoal: "MAINTENANCE",
      reason: `BMI'niz ${f(bmi)} (normal). Sağlıklı aralık ${f(healthyMin)}–${f(healthyMax)} kg ve bu aralıktasınız; kilonuzu korumak uygun. Dilerseniz kas kazanımını da hedefleyebilirsiniz.${caveat}`,
    };
  }
  return {
    suggestedGoal: "WEIGHT_LOSS",
    reason: `BMI'niz ${f(bmi)} (${BMI_CATEGORY_TEXT[category]}). Sağlıklı aralığın üst sınırı ${f(healthyMax)} kg; şu an ${f(round1(weightKg - healthyMax))} kg üstündesiniz. Kontrollü kilo vermek uygun olabilir${category === "OBESE" ? "; bir diyetisyen eşliğinde ilerlemeniz önerilir" : ""}.${caveat}`,
  };
}

function computeCore(input: EstimateInput): PersonalEstimate {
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

  let healthyWeightMinKg: number | null = null;
  let healthyWeightMaxKg: number | null = null;
  if (!minor) {
    healthyWeightMinKg = round1(18.5 * heightM * heightM);
    healthyWeightMaxKg = round1(24.9 * heightM * heightM);
  }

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
  const factor = ACTIVITY_FACTORS[activityLevel];
  const tdee = bmr * factor;

  let target = tdee;
  let adjustment = 0; // kcal; eksi = açık
  let adjustmentText = `${Math.round(tdee)} kcal (ayarlama yok)`;
  if (!minor) {
    if (goal === "WEIGHT_LOSS") {
      if (category === "UNDERWEIGHT") {
        warnings.push(
          "Vücut kitle indeksiniz zayıf aralıkta; kilo verme hedefi için kalori açığı uygulanmadı. Diyetisyeninizle konuşun.",
        );
      } else {
        if (category === "NORMAL") {
          warnings.push(
            `BMI'niz normal aralıkta; kilo vermek gerekmeyebilir (sağlıklı aralık ${f(healthyWeightMinKg ?? 0)}–${f(healthyWeightMaxKg ?? 0)} kg).`,
          );
        }
        const deficit = Math.min(tdee * 0.15, 750);
        const floor = Math.min(Math.max(gender === "MALE" ? 1500 : 1200, bmr), tdee);
        target = Math.max(tdee - deficit, floor);
        adjustment = target - tdee;
        adjustmentText = `${Math.round(tdee)} − %15 (${Math.round(-adjustment)} kcal) = ${Math.round(target)} kcal`;
        if (target > tdee - deficit) {
          warnings.push(
            "Güvenli alt kalori sınırına ulaşıldı; daha hızlı kilo kaybı için diyetisyen gözetimi gerekir.",
          );
          adjustmentText += " (güvenli alt sınıra çekildi)";
        }
      }
    } else if (goal === "WEIGHT_GAIN") {
      const surplus = Math.min(tdee * 0.1, 500);
      target = tdee + surplus;
      adjustment = surplus;
      adjustmentText = `${Math.round(tdee)} + %10 (${Math.round(surplus)} kcal) = ${Math.round(target)} kcal`;
    } else if (goal === "MUSCLE_GAIN") {
      const surplus = Math.min(tdee * 0.08, 400);
      target = tdee + surplus;
      adjustment = surplus;
      adjustmentText = `${Math.round(tdee)} + %8 (${Math.round(surplus)} kcal) = ${Math.round(target)} kcal`;
    } else if (goal === "MEDICAL") {
      warnings.push("Tıbbi hedefler için bu değerler yalnızca başlangıç içindir; hedefleri diyetisyeniniz belirler.");
    }
    if (goal === "WEIGHT_GAIN" && (category === "OVERWEIGHT" || category === "OBESE")) {
      warnings.push(
        `BMI'niz ${BMI_CATEGORY_TEXT[category]} aralığında; kilo alma hedefini diyetisyeninizle gözden geçirin.`,
      );
    }
    if (goal === "MUSCLE_GAIN" && category === "OBESE") {
      warnings.push("BMI'niz obez aralığında; kas kazanımı hedefini diyetisyeninizle gözden geçirin.");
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

  // 4) Vücut: hedef kiloya süre.
  let weeklyChangeKg: number | null = null;
  let weeksToGoal: number | null = null;
  const weeklyRaw = ((targetCalories - tdee) * 7) / KCAL_PER_KG;
  if (!minor && Math.abs(weeklyRaw) >= 0.05) {
    weeklyChangeKg = round2(weeklyRaw);
  }
  let timelineFormula: string | null = null;
  if (weeklyChangeKg !== null) {
    timelineFormula = `(${targetCalories} − ${Math.round(tdee)}) × 7 ÷ 7700 = ${f(weeklyChangeKg).replace("-", "−")} kg/hafta`;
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
        timelineFormula += ` → ${f(round1(Math.abs(diff)))} kg ÷ ${f(Math.abs(weeklyChangeKg))} ≈ ${weeks} hafta`;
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
  const adjustedWeight = !minor && bmi >= 30;
  const referenceWeight = adjustedWeight ? 25 * heightM * heightM + 0.25 * (weightKg - 25 * heightM * heightM) : weightKg;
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
  const rawProteinG = Math.round(referenceWeight * proteinPerKg);
  let proteinG = Math.min(rawProteinG, Math.floor((cal * 0.35) / 4));
  let fatG = Math.round((cal * 0.28) / 9);
  let carbsG = Math.round((cal - proteinG * 4 - fatG * 9) / 4);
  if (carbsG < MIN_CARBS_G) {
    // Düşük kalorilerde karbonhidrat tabanı korunur; yağdan (en az %20) ve gerekirse proteinden alınır.
    carbsG = MIN_CARBS_G;
    fatG = Math.max(Math.round((cal * 0.2) / 9), Math.round((cal - proteinG * 4 - carbsG * 4) / 9));
    proteinG = Math.max(0, Math.min(proteinG, Math.floor((cal - carbsG * 4 - fatG * 9) / 4)));
  }
  const pct = (grams: number, kcalPerG: number) => Math.round(((grams * kcalPerG) / cal) * 100);
  const rawFiberG = Math.round((14 * cal) / 1000);
  const macros = {
    proteinG,
    carbsG,
    fatG,
    proteinPct: pct(proteinG, 4),
    carbsPct: pct(carbsG, 4),
    fatPct: pct(fatG, 9),
    fiberG: Math.max(20, rawFiberG),
  };

  // 6) Su: EFSA yeterli alımının içecekten gelen kısmı (yemeklerden ~%20 gelir), 50 ml'ye yuvarlanır.
  const waterMl = round(WATER_TOTAL_AI_L[gender] * 1000 * WATER_FROM_DRINKS_SHARE, 50);

  const limits = {
    sodiumMgMax: 2000,
    addedSugarGMax: Math.round((cal * 0.1) / 4),
    saturatedFatGMax: Math.round((cal * 0.1) / 9),
  };

  const goalAdvice = buildGoalAdvice(category, round1(bmi), weightKg, healthyWeightMinKg, healthyWeightMaxKg);

  // 7) Adım adım döküm: kişinin kendi sayıları, kanıt düzeyi ve dayanak.
  const steps: EstimateStep[] = [
    {
      key: "bmr",
      title: "Bazal metabolizma (BMR)",
      formula: `10 × ${f(weightKg)} + 6,25 × ${f(input.heightCm)} − 5 × ${ageYears} ${
        gender === "MALE" ? "+ 5" : gender === "FEMALE" ? "− 161" : "− 78 (kadın/erkek ortalaması)"
      } = ${energy.bmr} kcal`,
      evidence: "VALIDATED",
      basis:
        "Mifflin-St Jeor denklemi (1990). ADA sistematik derlemesinde (Frankenfield 2005) incelenen denklemler arasında ölçülen değerin %10'u içinde en sık tahmin yapan denklem oldu. Yine de bireyde sapma olabilir; obezlerde doğruluğu daha düşüktür.",
    },
    {
      key: "tdee",
      title: "Günlük enerji harcaması (TDEE)",
      formula: `${energy.bmr} × ${f(factor)} (${ACTIVITY_LABELS[activityLevel]}) = ${energy.tdee} kcal`,
      evidence: "RULE_OF_THUMB",
      basis:
        "Aktivite katsayıları (1,2–1,9) pratik kurallardır; gerçek harcama kişiden kişiye değişir. Bu yüzden sonuç bir başlangıç noktasıdır: 2-3 hafta içinde kilonuz beklenenden farklı değişirse hedef kalori buna göre ayarlanmalıdır.",
    },
    {
      key: "target",
      title: "Hedef kalori",
      formula: `${adjustmentText}${targetCalories !== Math.round(target) ? ` → ${targetCalories} kcal (10'a yuvarlandı)` : ""}`,
      evidence: "RULE_OF_THUMB",
      basis:
        "Kalori açığı/fazlası yaygın klinik pratiğe dayanır (haftada yaklaşık 0,25–1 kg değişim hedeflenir); kesin bir eşik kanıtı yoktur. Güvenlik alt sınırları (kadın 1200, erkek 1500 kcal ve BMR'nin altına inmeme) bir uzlaşı kuralıdır.",
    },
    {
      key: "protein",
      title: "Protein",
      formula: `${f(round1(referenceWeight))} kg${adjustedWeight ? " (yüksek BMI için düzeltilmiş kilo)" : ""} × ${f(proteinPerKg)} g/kg = ${rawProteinG} g${
        proteinG !== rawProteinG ? ` → enerji sınırına göre ${proteinG} g` : ""
      }`,
      evidence: "GUIDELINE",
      basis:
        "Kilo verirken 1,2–1,6 g/kg protein, kas kaybını azaltmaya ve tokluğa yardımcı olur (AJCN 2015 derlemesi). Direnç antrenmanında ~1,6 g/kg üzerinde ek kas kazancı görülmedi (Morton 2018 meta-analizi). Günlük gereksinim (RDA) 0,8 g/kg'dır.",
    },
    {
      key: "fat_carbs",
      title: "Yağ ve karbonhidrat",
      formula: `Yağ: %28 × ${cal} ÷ 9 = ${fatG} g · Karbonhidrat: kalan enerji ÷ 4 = ${carbsG} g (en az ${MIN_CARBS_G} g)`,
      evidence: "GUIDELINE",
      basis:
        "Yetişkinlerde yağ için kabul edilebilir aralık enerjinin %20–35'idir; karbonhidratın günlük gereksinimi 130 g'dır (IOM/NASEM DRI). %28, bu aralıkta seçilmiş bir değerdir.",
    },
    {
      key: "fiber",
      title: "Lif",
      formula: `14 g × ${f(cal / 1000)} = ${rawFiberG} g${rawFiberG < 20 ? " → en az 20 g" : ""}`,
      evidence: "GUIDELINE",
      basis: "1000 kcal başına 14 g yeterli alım düzeyi (IOM DRI, 2005).",
    },
    {
      key: "water",
      title: "Su",
      formula: `Toplam su yeterli alımı ${f(WATER_TOTAL_AI_L[gender])} L × %80 (yemeklerden ~%20 gelir) ≈ ${waterMl} ml`,
      evidence: "GUIDELINE",
      basis:
        "EFSA (2010) yeterli alım: kadın 2,0 L, erkek 2,5 L toplam su (içecek + yemek), orta düzey aktivite ve ılıman hava için. Sıcak havada, yoğun egzersizde, hamilelik ve emzirmede ihtiyaç artar.",
    },
    {
      key: "limits",
      title: "Üst sınırlar",
      formula: `Sodyum < 2000 mg · Serbest şeker < %10 × ${cal} ÷ 4 = ${limits.addedSugarGMax} g · Doymuş yağ < %10 × ${cal} ÷ 9 = ${limits.saturatedFatGMax} g`,
      evidence: "GUIDELINE",
      basis: "DSÖ önerileri: sodyum günde 2 g'dan (5 g tuz), serbest şeker ve doymuş yağ enerjinin %10'undan az.",
    },
    {
      key: "bmi",
      title: "Beden kitle indeksi (BMI)",
      formula: `${f(weightKg)} ÷ (${f(heightM)})² = ${f(round1(bmi))}${category ? ` → ${BMI_CATEGORY_TEXT[category]}` : " (18 yaş altında sınıflama yapılmaz)"}`,
      evidence: "GUIDELINE",
      basis:
        "DSÖ yetişkin sınıflaması (<18,5 zayıf, 18,5–24,9 normal, 25–29,9 fazla kilolu, ≥30 obez). Nüfus düzeyinde bir risk göstergesidir; kas kütlesini, yağ dağılımını ve yaşı ayırt etmez.",
    },
  ];
  if (timelineFormula) {
    steps.push({
      key: "timeline",
      title: "Hedef kiloya süre",
      formula: timelineFormula,
      evidence: "RULE_OF_THUMB",
      basis:
        "1 kg vücut ağırlığı ≈ 7700 kcal varsayımı statik bir kuraldır. Hall ve ark. bu kuralın kaybı olduğundan hızlı gösterdiğini bildirdi: kilo azaldıkça harcama düştüğü için gerçek süre genelde daha uzundur.",
    });
  }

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
    limits,
    meals: [
      { mealType: "BREAKFAST", calories: round(cal * 0.25, 5) },
      { mealType: "LUNCH", calories: round(cal * 0.3, 5) },
      { mealType: "SNACK", calories: round(cal * 0.15, 5) },
      { mealType: "DINNER", calories: round(cal * 0.3, 5) },
    ],
    dietitianPlanCalories: input.dietitianPlanCalories,
    goalAdvice,
    goalPreviews: [],
    steps,
  };
}

export function computePersonalEstimate(input: EstimateInput): PersonalEstimate {
  const estimate = computeCore(input);
  // 18 yaş altında hedefe göre ayarlama yapılmadığı için seçenekler arasında fark olmaz; önizleme verilmez.
  if (!estimate.ready || !estimate.inputs || estimate.inputs.ageYears < ADULT_AGE) {
    return estimate;
  }
  const goalPreviews: GoalPreview[] = PREVIEW_GOALS.map((goal) => {
    const preview = computeCore({ ...input, goal, targetWeightKg: null });
    return {
      goal,
      targetCalories: preview.energy?.targetCalories ?? 0,
      weeklyChangeKg: preview.body?.weeklyChangeKg ?? null,
    };
  });
  return { ...estimate, goalPreviews };
}
