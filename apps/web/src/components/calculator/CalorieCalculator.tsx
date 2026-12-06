"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Droplets, Flame, Scale, TrendingDown } from "lucide-react";
import {
  BMI_CATEGORY_LABELS,
  CalorieCalculatorInputSchema,
  type ActivityLevel,
  type CalorieCalculatorInput,
  type CalorieCalculatorResult,
  type Gender,
  type Goal,
} from "@dietisy/shared";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EstimateSteps } from "@/components/reference/EstimateSteps";
import { cn } from "@/lib/utils";

type CalcGoal = Exclude<Goal, "MEDICAL">;

const GENDERS: Array<{ value: Gender; label: string }> = [
  { value: "FEMALE", label: "Kadın" },
  { value: "MALE", label: "Erkek" },
];

const ACTIVITIES: Array<{ value: ActivityLevel; label: string }> = [
  { value: "SEDENTARY", label: "Hareketsiz (masa başı, düzenli egzersiz yok)" },
  { value: "LIGHT", label: "Hafif aktif (haftada 1-3 gün egzersiz)" },
  { value: "MODERATE", label: "Orta aktif (haftada 3-5 gün egzersiz)" },
  { value: "ACTIVE", label: "Aktif (haftada 6-7 gün egzersiz)" },
  { value: "VERY_ACTIVE", label: "Çok aktif (günde 2 antrenman / ağır fiziksel iş)" },
];

const GOALS: Array<{ value: CalcGoal; label: string }> = [
  { value: "WEIGHT_LOSS", label: "Kilo vermek" },
  { value: "MAINTENANCE", label: "Kilomu korumak" },
  { value: "WEIGHT_GAIN", label: "Kilo almak" },
  { value: "MUSCLE_GAIN", label: "Kas kazanmak" },
];

const GOAL_LABELS: Record<Goal, string> = {
  WEIGHT_LOSS: "Kilo vermek",
  MAINTENANCE: "Kilomu korumak",
  WEIGHT_GAIN: "Kilo almak",
  MUSCLE_GAIN: "Kas kazanmak",
  MEDICAL: "Tıbbi hedef",
};

const fmt = (value: number) => String(value).replace(".", ",");
const kcal = (value: number) => value.toLocaleString("tr-TR");

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50",
      )}
    >
      {children}
    </button>
  );
}

// Herkese açık kalori ve makro hesaplayıcı (giriş gerektirmez). Hesap API'de yapılır; danışana özel
// tahminle aynı formülleri kullanır. `compact`: ana sayfa için kısa sonuç, ayrıntı için sayfaya yönlendirir.
export function CalorieCalculator({ compact = false }: { compact?: boolean }) {
  const [gender, setGender] = useState<Gender>("FEMALE");
  const [goal, setGoal] = useState<CalcGoal>("WEIGHT_LOSS");
  const [activity, setActivity] = useState<ActivityLevel>("LIGHT");
  const [age, setAge] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<CalorieCalculatorInput | null>(null);

  const query = trpc.calculator.estimate.useQuery(submitted as CalorieCalculatorInput, {
    enabled: submitted !== null,
    staleTime: Infinity,
    retry: false,
  });

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = CalorieCalculatorInputSchema.safeParse({
      age,
      gender,
      heightCm: height.replace(",", "."),
      weightKg: weight.replace(",", "."),
      activityLevel: activity,
      goal,
      ...(targetWeight.trim() && goal !== "MAINTENANCE" ? { targetWeightKg: targetWeight.replace(",", ".") } : {}),
    });
    if (!parsed.success) {
      setFormError("Lütfen geçerli değerler gir: yaş 14-100, boy 100-250 cm, kilo 25-400 kg.");
      return;
    }
    setFormError(null);
    setSubmitted(parsed.data);
  }

  const result = query.data;

  return (
    <div className="space-y-6">
      <Card className="rounded-3xl p-5 sm:p-7">
        <form onSubmit={onSubmit} className="space-y-5" aria-label="Kalori hesaplayıcı">
          <div className="space-y-2">
            <Label>Cinsiyet</Label>
            <div className="flex flex-wrap gap-2">
              {GENDERS.map((g) => (
                <Choice key={g.value} active={gender === g.value} onClick={() => setGender(g.value)}>
                  {g.label}
                </Choice>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="calc-age">Yaş</Label>
              <Input id="calc-age" inputMode="numeric" placeholder="örn. 30" value={age} onChange={(e) => setAge(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="calc-height">Boy (cm)</Label>
              <Input id="calc-height" inputMode="decimal" placeholder="örn. 170" value={height} onChange={(e) => setHeight(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="calc-weight">Kilo (kg)</Label>
              <Input id="calc-weight" inputMode="decimal" placeholder="örn. 72" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="calc-activity">Aktivite düzeyi</Label>
            <select
              id="calc-activity"
              value={activity}
              onChange={(e) => setActivity(e.target.value as ActivityLevel)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {ACTIVITIES.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Hedefin</Label>
            <div className="flex flex-wrap gap-2">
              {GOALS.map((g) => (
                <Choice key={g.value} active={goal === g.value} onClick={() => setGoal(g.value)}>
                  {g.label}
                </Choice>
              ))}
            </div>
          </div>

          {goal !== "MAINTENANCE" && (
            <div className="space-y-1.5 sm:max-w-xs">
              <Label htmlFor="calc-target">Hedef kilo (kg, isteğe bağlı)</Label>
              <Input
                id="calc-target"
                inputMode="decimal"
                placeholder="Ulaşma süresini görmek için"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
              />
            </div>
          )}

          {formError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {formError}
            </p>
          )}
          <Button type="submit" size="lg" className="rounded-full" disabled={query.isFetching}>
            {query.isFetching ? "Hesaplanıyor..." : "Hesapla"}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </form>
      </Card>

      {query.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          Hesaplama şu an yapılamadı, lütfen biraz sonra tekrar dene.
        </p>
      )}
      {result && <CalculatorResult result={result} compact={compact} />}
    </div>
  );
}

function CalculatorResult({ result, compact }: { result: CalorieCalculatorResult; compact: boolean }) {
  if (!result.ready || !result.energy || !result.body || !result.macros || !result.water) {
    return (
      <p role="alert" className="text-sm font-medium text-destructive">
        {result.invalidReason ?? "Bu bilgilerle hesap yapılamadı."}
      </p>
    );
  }
  const { energy, body, macros, water } = result;
  const bmiLabel = body.bmiCategory ? BMI_CATEGORY_LABELS[body.bmiCategory] : null;

  return (
    <div className="space-y-5" aria-live="polite">
      <Card className="overflow-hidden rounded-3xl border-0 bg-forest p-6 text-forest-foreground sm:p-8">
        <p className="eyebrow text-lime">Günlük hedef kalorin</p>
        <p className="mt-2 font-display text-6xl font-extrabold tracking-tight tabular sm:text-7xl">
          {kcal(energy.targetCalories)}
          <span className="ml-2 text-2xl font-bold text-lime">kcal</span>
        </p>
        <p className="mt-2 text-forest-foreground/80">
          Esnek aralık: {kcal(energy.calorieMin)} – {kcal(energy.calorieMax)} kcal. Bazal metabolizman (BMR) {kcal(energy.bmr)} kcal,
          günlük toplam harcaman (TDEE) {kcal(energy.tdee)} kcal.
        </p>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl p-4">
          <Scale className="h-5 w-5 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Vücut kitle indeksi</p>
          <p className="font-display text-2xl font-bold tabular">{fmt(body.bmi)}</p>
          {bmiLabel && <p className="text-sm text-foreground/70">{bmiLabel}</p>}
        </Card>
        <Card className="rounded-2xl p-4">
          <Flame className="h-5 w-5 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Sağlıklı kilo aralığı</p>
          <p className="font-display text-2xl font-bold tabular">
            {body.healthyWeightMinKg !== null && body.healthyWeightMaxKg !== null
              ? `${fmt(body.healthyWeightMinKg)}–${fmt(body.healthyWeightMaxKg)} kg`
              : "—"}
          </p>
        </Card>
        <Card className="rounded-2xl p-4">
          <Droplets className="h-5 w-5 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Günlük su</p>
          <p className="font-display text-2xl font-bold tabular">{fmt(water.ml / 1000)} L</p>
          <p className="text-sm text-foreground/70">yaklaşık {water.glasses} bardak</p>
        </Card>
        <Card className="rounded-2xl p-4">
          <TrendingDown className="h-5 w-5 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Tahmini değişim</p>
          <p className="font-display text-2xl font-bold tabular">
            {body.weeklyChangeKg !== null ? `${fmt(body.weeklyChangeKg)} kg/hafta` : "Kilo koruma"}
          </p>
          {body.weeksToGoal !== null && <p className="text-sm text-foreground/70">hedefe yaklaşık {body.weeksToGoal} hafta</p>}
        </Card>
      </div>

      <Card className="rounded-3xl p-5">
        <h3 className="text-base font-bold text-foreground">Makro dağılımın</h3>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full" role="img" aria-label="Protein, karbonhidrat ve yağ dağılımı">
          <div className="bg-primary" style={{ width: `${macros.proteinPct}%` }} />
          <div className="bg-lime" style={{ width: `${macros.carbsPct}%` }} />
          <div className="bg-forest/70" style={{ width: `${macros.fatPct}%` }} />
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
          {[
            ["Protein", macros.proteinG, macros.proteinPct, "bg-primary"],
            ["Karbonhidrat", macros.carbsG, macros.carbsPct, "bg-lime"],
            ["Yağ", macros.fatG, macros.fatPct, "bg-forest/70"],
          ].map(([label, grams, pct, color]) => (
            <div key={String(label)} className="flex items-center gap-2">
              <span className={cn("h-3 w-3 rounded-full", String(color))} />
              <div>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-bold tabular text-foreground">
                  {grams} g · %{pct}
                </dd>
              </div>
            </div>
          ))}
          <div>
            <dt className="text-muted-foreground">Lif</dt>
            <dd className="font-bold tabular text-foreground">en az {macros.fiberG} g</dd>
          </div>
        </dl>
      </Card>

      {result.goalPreviews.length > 0 && (
        <Card className="rounded-3xl p-5">
          <h3 className="text-base font-bold text-foreground">Hedefe göre karşılaştırma</h3>
          <ul className="mt-3 divide-y text-sm">
            {result.goalPreviews.map((preview) => (
              <li key={preview.goal} className="flex items-center justify-between gap-3 py-2">
                <span className="text-foreground">{GOAL_LABELS[preview.goal]}</span>
                <span className="font-bold tabular text-foreground">
                  {kcal(preview.targetCalories)} kcal
                  {preview.weeklyChangeKg !== null && (
                    <span className="ml-2 font-normal text-muted-foreground">({fmt(preview.weeklyChangeKg)} kg/hafta)</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(result.warnings.length > 0 || result.assumptions.length > 0) && (
        <ul className="space-y-2 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm text-foreground/90">
          {[...result.warnings, ...result.assumptions].map((text) => (
            <li key={text}>• {text}</li>
          ))}
        </ul>
      )}

      {!compact && <EstimateSteps steps={result.steps} />}

      <Card className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-sage p-5">
        <div className="max-w-xl">
          <p className="font-display text-xl font-bold text-foreground">Bu sadece bir başlangıç tahmini</p>
          <p className="mt-1 text-sm text-foreground/75">
            Kesin plan için bir diyetisyen gerekir: hastalıklarını, alerjilerini ve günlük düzenini bilir. Ücretsiz kaydol, bu
            değerleri profilinde kaydet ve onaylı diyetisyenlerden birine ulaş.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="rounded-full">
            <Link href="/kayit?rol=danisan">Ücretsiz kaydol</Link>
          </Button>
          {compact ? (
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/kalori-hesaplama">Hesabın ayrıntıları</Link>
            </Button>
          ) : (
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/diyetisyenler">Diyetisyen bul</Link>
            </Button>
          )}
        </div>
      </Card>

      <p className="text-xs text-muted-foreground">
        Bu hesaplayıcı genel bilgi içindir, tıbbi tavsiye değildir. Hamilelik, emzirme, 18 yaş altı veya bir hastalığın varsa
        değerleri mutlaka bir diyetisyen ya da hekimle doğrula.
      </p>
    </div>
  );
}
