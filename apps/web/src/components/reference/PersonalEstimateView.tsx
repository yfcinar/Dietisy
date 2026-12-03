"use client";

import Link from "next/link";
import {
  BMI_CATEGORY_LABELS,
  PERSONAL_ESTIMATE_FIELD_LABELS,
  type ActivityLevel,
  type Goal,
  type PersonalEstimate,
} from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { MEAL_TYPE_LABELS } from "@/components/diet-plans/diet-plan-ui";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const GOAL_LABELS: Record<Goal, string> = {
  WEIGHT_LOSS: "Kilo verme",
  WEIGHT_GAIN: "Kilo alma",
  MAINTENANCE: "Kilo koruma",
  MUSCLE_GAIN: "Kas kazanma",
  MEDICAL: "Tıbbi hedef",
};

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  SEDENTARY: "Hareketsiz",
  LIGHT: "Hafif aktif",
  MODERATE: "Orta aktif",
  ACTIVE: "Aktif",
  VERY_ACTIVE: "Çok aktif",
};

const BMI_BADGE: Record<string, "success" | "warning" | "destructive"> = {
  NORMAL: "success",
  UNDERWEIGHT: "warning",
  OVERWEIGHT: "warning",
  OBESE: "destructive",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold text-foreground">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

// Danışana özel TAHMİNİ günlük değerler. Hesap sunucuda yapılır (clients.personalEstimate);
// bu bileşen yalnızca gösterir.
export function PersonalEstimateView() {
  const estimateQuery = trpc.clients.personalEstimate.useQuery();

  if (estimateQuery.isLoading) {
    return <Skeleton className="h-64 rounded-lg" />;
  }
  if (estimateQuery.isError) {
    return <QueryErrorNotice message={estimateQuery.error.message} onRetry={() => estimateQuery.refetch()} />;
  }
  const estimate = estimateQuery.data;
  if (!estimate) {
    return null;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Sana özel tahmini değerler</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Profilindeki bilgilerden genel formüllerle hesaplanır. Bunlar bir tahmindir, tıbbi öneri değildir;
          diyetisyeninin planı her zaman önceliklidir.
        </p>
      </div>

      {!estimate.ready ? <NotReady estimate={estimate} /> : <Ready estimate={estimate} />}
    </div>
  );
}

function NotReady({ estimate }: { estimate: PersonalEstimate }) {
  return (
    <Card className="space-y-3 p-5">
      {estimate.invalidReason ? (
        <p className="text-sm text-foreground">{estimate.invalidReason}</p>
      ) : (
        <>
          <p className="text-sm font-medium text-foreground">Değerlerini hesaplayabilmemiz için profilini tamamla</p>
          <p className="text-sm text-muted-foreground">Eksik bilgiler:</p>
          <ul className="list-disc pl-5 text-sm text-foreground">
            {estimate.missing.map((field) => (
              <li key={field}>{PERSONAL_ESTIMATE_FIELD_LABELS[field]}</li>
            ))}
          </ul>
        </>
      )}
      {estimate.dietitianPlanCalories !== null && (
        <p className="text-sm text-muted-foreground">
          Diyetisyeninin planındaki günlük kalori hedefi: <strong>{estimate.dietitianPlanCalories} kcal</strong>
        </p>
      )}
      <Link href="/danisan/profil" className="inline-block text-sm font-medium text-primary hover:underline">
        Profilimi tamamla →
      </Link>
    </Card>
  );
}

function Ready({ estimate }: { estimate: PersonalEstimate }) {
  const { inputs, energy, body, macros, water, limits } = estimate;
  if (!inputs || !energy || !body || !macros || !water || !limits) {
    return null;
  }
  const planDiffers =
    estimate.dietitianPlanCalories !== null &&
    Math.abs(estimate.dietitianPlanCalories - energy.targetCalories) / energy.targetCalories > 0.1;

  return (
    <>
      {estimate.warnings.length > 0 && (
        <Alert variant="destructive">
          <AlertDescription>
            <ul className="list-disc space-y-1 pl-5">
              {estimate.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">Günlük enerji hedefi</p>
            <p className="mt-1 text-4xl font-semibold text-foreground">
              {energy.targetCalories} <span className="text-lg font-normal text-muted-foreground">kcal</span>
            </p>
            <p className="text-sm text-muted-foreground">
              Aralık: {energy.calorieMin}–{energy.calorieMax} kcal · Hedef: {GOAL_LABELS[inputs.goal]}
              {energy.adjustmentPct !== 0 &&
                ` (${energy.adjustmentPct > 0 ? "+" : ""}${energy.adjustmentPct}% ${energy.adjustmentPct > 0 ? "fazla" : "açık"})`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <Stat label="Bazal metabolizma" value={`${energy.bmr} kcal`} hint="Dinlenirken harcanan" />
            <Stat label="Günlük harcama" value={`${energy.tdee} kcal`} hint={ACTIVITY_LABELS[inputs.activityLevel]} />
          </div>
        </div>
        {estimate.dietitianPlanCalories !== null && (
          <p className="rounded-md bg-accent px-3 py-2 text-sm text-foreground">
            Diyetisyeninin aktif planındaki hedef: <strong>{estimate.dietitianPlanCalories} kcal</strong>.{" "}
            {planDiffers
              ? "Bu tahminden belirgin farklı; plan diyetisyeninin değerlendirmesine dayanır, onu esas al."
              : "Tahminle uyumlu."}
          </p>
        )}
      </Card>

      <Card className="space-y-4 p-5">
        <p className="text-xs font-semibold uppercase text-muted-foreground">Günlük makro hedefleri</p>
        <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label="Makro dağılımı">
          <div className="bg-primary" style={{ width: `${macros.proteinPct}%` }} />
          <div className="bg-primary/60" style={{ width: `${macros.carbsPct}%` }} />
          <div className="bg-primary/30" style={{ width: `${macros.fatPct}%` }} />
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Stat label="Protein" value={`${macros.proteinG} g`} hint={`%${macros.proteinPct} enerji`} />
          <Stat label="Karbonhidrat" value={`${macros.carbsG} g`} hint={`%${macros.carbsPct} enerji`} />
          <Stat label="Yağ" value={`${macros.fatG} g`} hint={`%${macros.fatPct} enerji`} />
          <Stat label="Lif" value={`${macros.fiberG} g`} hint="en az" />
        </div>
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        <Card className="space-y-4 p-5">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Su ve üst sınırlar</p>
          <Stat label="Günlük su" value={`${(water.ml / 1000).toFixed(2).replace(/\.?0+$/, "")} L`} hint={`yaklaşık ${water.glasses} bardak (200 ml)`} />
          <ul className="space-y-1 text-sm text-foreground">
            <li>
              Sodyum: en çok <strong>{limits.sodiumMgMax} mg</strong>
            </li>
            <li>
              Eklenmiş şeker: en çok <strong>{limits.addedSugarGMax} g</strong>
            </li>
            <li>
              Doymuş yağ: en çok <strong>{limits.saturatedFatGMax} g</strong>
            </li>
          </ul>
        </Card>

        <Card className="space-y-4 p-5">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Vücut</p>
          <div className="flex items-center gap-3">
            <Stat label="Beden kitle indeksi" value={String(body.bmi)} />
            {body.bmiCategory && (
              <Badge variant={BMI_BADGE[body.bmiCategory]}>{BMI_CATEGORY_LABELS[body.bmiCategory]}</Badge>
            )}
          </div>
          {body.healthyWeightMinKg !== null && body.healthyWeightMaxKg !== null && (
            <p className="text-sm text-foreground">
              Boyuna göre sağlıklı kilo aralığı: <strong>{body.healthyWeightMinKg}–{body.healthyWeightMaxKg} kg</strong>
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            Hesapta kullanılan kilo: {inputs.weightKg} kg (
            {inputs.weightSource === "PROGRESS_LOG" && inputs.weightDate
              ? `son ölçümün, ${formatDate(inputs.weightDate)}`
              : "profildeki kilo"}
            )
          </p>
          {body.weeklyChangeKg !== null && (
            <p className="text-sm text-foreground">
              Tahmini değişim: <strong>{body.weeklyChangeKg > 0 ? "+" : ""}{body.weeklyChangeKg} kg/hafta</strong>
              {body.weeksToGoal !== null && inputs.targetWeightKg !== null && (
                <> — {inputs.targetWeightKg} kg hedefine yaklaşık <strong>{body.weeksToGoal} hafta</strong></>
              )}
            </p>
          )}
        </Card>
      </div>

      <Card className="space-y-3 p-5">
        <p className="text-xs font-semibold uppercase text-muted-foreground">Öğünlere dağılım (örnek)</p>
        <ul className="grid gap-2 sm:grid-cols-4">
          {estimate.meals.map((meal) => (
            <li key={meal.mealType} className="rounded-md bg-muted/50 px-3 py-2 text-sm">
              <span className="block text-muted-foreground">{MEAL_TYPE_LABELS[meal.mealType]}</span>
              <span className="font-semibold text-foreground">{meal.calories} kcal</span>
            </li>
          ))}
        </ul>
      </Card>

      {estimate.assumptions.length > 0 && (
        <Card className="space-y-2 bg-muted/30 p-4">
          <p className="text-sm font-medium text-foreground">Varsayımlar</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {estimate.assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
          <Link href="/danisan/profil" className="inline-block text-sm font-medium text-primary hover:underline">
            Profilimi tamamla, daha doğru sonuç al →
          </Link>
        </Card>
      )}

      <details className="rounded-md border p-4 text-sm text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">Nasıl hesaplandı?</summary>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>Bazal metabolizma: Mifflin-St Jeor denklemi (yaş, boy, kilo, cinsiyet).</li>
          <li>Günlük harcama: bazal metabolizma × aktivite katsayısı (1.2 – 1.9).</li>
          <li>Hedef: kilo vermede en çok %15 (en çok 750 kcal) açık, kilo almada %10, kas kazanımında %8 fazla.</li>
          <li>Protein: hedefe göre 0.9–1.8 g/kg (yüksek BMI&apos;da düzeltilmiş kilo), yağ: enerjinin %28&apos;i, karbonhidrat: kalan (en az 130 g).</li>
          <li>Lif: 1000 kcal başına 14 g. Su: kilo başına yaklaşık 33 ml. Sodyum, şeker ve doymuş yağ üst sınırları DSÖ önerilerindendir.</li>
          <li>18 yaş altında, hamilelik/emzirme ve hastalık durumlarında bu formüller yetersizdir; diyetisyeninize danışın.</li>
        </ul>
      </details>
    </>
  );
}
