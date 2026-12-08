"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Calculator, Copy, Flame, RotateCcw, Share2, Target, X } from "lucide-react";
import {
  BMR_ACTIVITY_MAX,
  BMR_ACTIVITY_MIN,
  BMR_BMI_CATEGORY_LABELS,
  BmrCalculatorInputSchema,
  type BmrBmiCategory,
  type BmrCalculatorInput,
  type BmrCalculatorResult,
  type BmrGender,
} from "@dietisy/shared";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ACTIVITY_PRESETS: Array<{ value: number; label: string }> = [
  { value: 1, label: "Bazal" },
  { value: 1.2, label: "Hareketsiz" },
  { value: 1.375, label: "Hafif aktif" },
  { value: 1.55, label: "Orta aktif" },
  { value: 1.725, label: "Aktif" },
  { value: 1.9, label: "Çok aktif" },
];

const BMI_TONE: Record<BmrBmiCategory, string> = {
  UNDERWEIGHT: "text-sky-700 bg-sky-100",
  NORMAL: "text-emerald-800 bg-emerald-100",
  OVERWEIGHT: "text-amber-800 bg-amber-100",
  OBESE_1: "text-orange-800 bg-orange-100",
  OBESE_2: "text-red-800 bg-red-100",
  OBESE_3: "text-red-900 bg-red-200",
};

// BKİ ölçeği: 15-40 arasını DSÖ sınıflarına böler.
const BMI_SCALE = { min: 15, max: 40 };
const BMI_SEGMENTS = [
  { upTo: 18.5, color: "bg-sky-500" },
  { upTo: 25, color: "bg-emerald-500" },
  { upTo: 30, color: "bg-amber-500" },
  { upTo: 35, color: "bg-orange-500" },
  { upTo: 40, color: "bg-red-500" },
];

const fmt = (value: number, digits = 1) => value.toLocaleString("tr-TR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const kcal = (value: number) => Math.round(value).toLocaleString("tr-TR");

function presetLabel(factor: number): string {
  const nearest = ACTIVITY_PRESETS.reduce((best, p) => (Math.abs(p.value - factor) < Math.abs(best.value - factor) ? p : best));
  return Math.abs(nearest.value - factor) < 0.06 ? nearest.label : "Özel";
}

function resultText(input: BmrCalculatorInput, result: BmrCalculatorResult): string {
  return [
    `Dietisy BMH hesabı — ${input.gender === "MALE" ? "Erkek" : "Kadın"}, ${input.age} yaş, ${input.heightCm} cm, ${input.weightKg} kg, FA ${fmt(input.activityFactor, 2)}`,
    `BKİ: ${fmt(result.bmi, 2)} kg/m² (${BMR_BMI_CATEGORY_LABELS[result.bmiCategory]})`,
    `İdeal ağırlık: ${fmt(result.idealWeightKg, 2)} kg`,
    ...result.formulas.map((f) => `${f.label}: ${fmt(f.kcal)} kcal`),
    `Ortalama: ${fmt(result.averageKcal)} kcal`,
    "dietisy.com/kalori-hesaplama",
  ].join("\n");
}

// Sonucu markalı bir görsele çizer (paylaşmak için PNG).
async function buildShareImage(input: BmrCalculatorInput, result: BmrCalculatorResult): Promise<Blob | null> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const FONT = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  ctx.fillStyle = "#f1f6ec";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#0f2a1d";
  ctx.fillRect(0, 0, width, 230);

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText("dietisy", 70, 148);
  const wordWidth = ctx.measureText("dietisy").width;
  ctx.fillStyle = "#bef264";
  ctx.beginPath();
  ctx.ellipse(70 + wordWidth + 26, 92, 22, 14, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#0f2a1d";
  ctx.font = `800 62px ${FONT}`;
  ctx.fillText("Bazal metabolizma (BMH)", 70, 340);
  ctx.fillStyle = "#6b7a6f";
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(
    `${input.gender === "MALE" ? "Erkek" : "Kadın"} · ${input.age} yaş · ${input.heightCm} cm · ${input.weightKg} kg · FA ${fmt(input.activityFactor, 2)}`,
    70,
    396,
  );

  const row = (label: string, value: string, y: number, fill: string, color: string) => {
    ctx.fillStyle = "#2b3a30";
    ctx.font = `600 42px ${FONT}`;
    ctx.fillText(label, 70, y + 8);
    ctx.font = `800 40px ${FONT}`;
    const w = ctx.measureText(value).width + 56;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(width - 70 - w, y - 44, w, 76, 38);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(value, width - 70 - w + 28, y + 8);
  };

  row("BKİ", `${fmt(result.bmi, 2)} · ${BMR_BMI_CATEGORY_LABELS[result.bmiCategory]}`, 500, "#15803d", "#ffffff");
  row("İdeal ağırlık", `${fmt(result.idealWeightKg, 2)} kg`, 600, "#eaf3e2", "#0f2a1d");
  result.formulas.forEach((f, i) => row(f.label, `${fmt(f.kcal)} kcal`, 740 + i * 100, "#eaf3e2", "#0f2a1d"));
  row("Ortalama", `${fmt(result.averageKcal)} kcal`, 1180, "#0f2a1d", "#bef264");

  ctx.fillStyle = "#6b7a6f";
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText("dietisy.com/kalori-hesaplama · Tahmindir, klinik karar değildir.", 70, 1300);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}

// Sayı girişi: üstte etiket, ortada büyük değer, sağda birim. Mobilde dokunması kolay (44 px+).
function NumberField({
  label,
  unit,
  value,
  onChange,
  placeholder,
  inputMode = "decimal",
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  inputMode?: "decimal" | "numeric";
}) {
  return (
    <label className="group block min-w-0 rounded-2xl border bg-background/60 px-3.5 pb-2.5 pt-2 transition-colors focus-within:border-primary focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/15">
      <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="mt-0.5 flex items-baseline gap-1.5">
        <input
          inputMode={inputMode}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={label}
          className="w-full min-w-0 bg-transparent font-display text-2xl font-bold tabular text-foreground outline-none placeholder:text-muted-foreground/40"
        />
        <span className="shrink-0 text-xs font-semibold text-muted-foreground">{unit}</span>
      </span>
    </label>
  );
}

function BmiGauge({ bmi }: { bmi: number }) {
  const span = BMI_SCALE.max - BMI_SCALE.min;
  const position = Math.min(100, Math.max(0, ((bmi - BMI_SCALE.min) / span) * 100));
  let previous = BMI_SCALE.min;
  return (
    <div className="mt-3">
      <div className="relative">
        <div className="flex h-2.5 overflow-hidden rounded-full">
          {BMI_SEGMENTS.map((segment) => {
            const width = ((segment.upTo - previous) / span) * 100;
            previous = segment.upTo;
            return <div key={segment.upTo} className={segment.color} style={{ width: `${width}%` }} />;
          })}
        </div>
        <div className="absolute -top-1 -translate-x-1/2" style={{ left: `${position}%` }} aria-hidden>
          <div className="h-[18px] w-[18px] rounded-full border-[3px] border-white bg-forest shadow" />
        </div>
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] font-semibold text-muted-foreground tabular">
        <span>15</span>
        <span>18,5</span>
        <span>25</span>
        <span>30</span>
        <span>35</span>
        <span>40</span>
      </div>
    </div>
  );
}

// Herkese açık BMH hesaplayıcı: beş formül yan yana, FA katsayısıyla. Hesap API'de yapılır.
export function BmrCalculator() {
  const [age, setAge] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [factor, setFactor] = useState(1);
  const [gender, setGender] = useState<BmrGender>("MALE");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<BmrCalculatorInput | null>(null);
  const [warningClosed, setWarningClosed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const query = trpc.calculator.bmr.useQuery(submitted as BmrCalculatorInput, {
    enabled: submitted !== null,
    staleTime: Infinity,
    retry: false,
  });
  const result = query.data;

  // Sonuç geldiğinde (özellikle mobilde, sonuç formun altında) görünür alana kaydır.
  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  function parseForm(overrides: Partial<{ weight: string }> = {}): BmrCalculatorInput | null {
    const parsed = BmrCalculatorInputSchema.safeParse({
      age,
      gender,
      heightCm: height.replace(",", "."),
      weightKg: (overrides.weight ?? weight).replace(",", "."),
      activityFactor: factor,
    });
    if (!parsed.success) {
      setFormError("Lütfen geçerli değerler gir: yaş 10-100, boy 100-250 cm, kilo 25-400 kg.");
      return null;
    }
    setFormError(null);
    return parsed.data;
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const input = parseForm();
    if (input) setSubmitted(input);
  }

  function clearAll() {
    setAge("");
    setHeight("");
    setWeight("");
    setFactor(1);
    setGender("MALE");
    setSubmitted(null);
    setFormError(null);
    setNotice(null);
    setWarningClosed(false);
  }

  function transferIdealWeight() {
    if (!result) return;
    const next = String(result.idealWeightKg);
    setWeight(next);
    const input = parseForm({ weight: next });
    if (input) setSubmitted(input);
  }

  async function copyResult() {
    if (!submitted || !result) return;
    try {
      await navigator.clipboard.writeText(resultText(submitted, result));
      setNotice("Sonuç panoya kopyalandı.");
    } catch {
      setNotice("Kopyalanamadı, tarayıcı izni gerekebilir.");
    }
  }

  async function shareImage() {
    if (!submitted || !result) return;
    const blob = await buildShareImage(submitted, result);
    if (!blob) {
      setNotice("Görsel oluşturulamadı.");
      return;
    }
    const file = new File([blob], "dietisy-bmh.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Dietisy BMH hesabı" });
        return;
      } catch {
        /* kullanıcı paylaşımı kapattı: indirmeye düş */
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dietisy-bmh.png";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Görsel indirildi.");
  }

  const kcals = result?.formulas.map((f) => f.kcal) ?? [];
  const minKcal = Math.min(...kcals);
  const maxKcal = Math.max(...kcals);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
      {/* ── Giriş paneli ── */}
      <section className="min-w-0 rounded-3xl border border-forest/10 bg-card p-5 shadow-sm sm:p-7 lg:sticky lg:top-24">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sage text-primary">
            <Calculator className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-tight text-foreground">BMH hesaplama</h2>
            <p className="text-sm text-muted-foreground">Yaş, boy, kilo ve aktivite düzeyin</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-5" aria-label="BMH hesaplayıcı">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-muted p-1.5" role="group" aria-label="Cinsiyet">
            {(["MALE", "FEMALE"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={gender === value}
                onClick={() => setGender(value)}
                className={cn(
                  "h-11 rounded-xl text-sm font-bold transition-all",
                  gender === value ? "bg-card text-primary shadow-sm ring-1 ring-forest/10" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {value === "MALE" ? "Erkek" : "Kadın"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <NumberField label="Yaş" unit="yıl" value={age} onChange={setAge} placeholder="23" inputMode="numeric" />
            <NumberField label="Boy" unit="cm" value={height} onChange={setHeight} placeholder="167" />
            <NumberField label="Kilo" unit="kg" value={weight} onChange={setWeight} placeholder="70" />
          </div>

          <div className="rounded-2xl border bg-background/60 p-4">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Fiziksel aktivite katsayısı</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-primary">{presetLabel(factor)}</p>
              </div>
              <input
                aria-label="FA katsayısı"
                inputMode="decimal"
                value={String(factor).replace(".", ",")}
                onChange={(e) => {
                  const value = Number(e.target.value.replace(",", "."));
                  if (!Number.isNaN(value)) setFactor(Math.min(BMR_ACTIVITY_MAX, Math.max(BMR_ACTIVITY_MIN, value)));
                }}
                className="w-20 shrink-0 rounded-xl border bg-card px-2 py-1 text-center font-display text-2xl font-bold tabular text-foreground outline-none focus:border-primary"
              />
            </div>
            <input
              type="range"
              aria-label="Fiziksel aktivite katsayısı"
              min={BMR_ACTIVITY_MIN}
              max={BMR_ACTIVITY_MAX}
              step={0.025}
              value={factor}
              onChange={(e) => setFactor(Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer accent-primary"
            />
            <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              <div className="flex w-max gap-1.5">
                {ACTIVITY_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setFactor(preset.value)}
                    aria-pressed={factor === preset.value}
                    className={cn(
                      "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                      factor === preset.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/50",
                    )}
                  >
                    {preset.value.toLocaleString("tr-TR")} · {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">1,0 yalnızca bazal metabolizmadır; hareket arttıkça katsayı yükselir.</p>
          </div>

          {formError && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {formError}
            </p>
          )}

          <div className="flex gap-2.5">
            <Button type="submit" size="lg" className="h-13 min-h-[3.25rem] flex-1 rounded-2xl bg-forest text-base font-extrabold tracking-wide text-forest-foreground shadow-md shadow-forest/20 hover:bg-forest/90" disabled={query.isFetching}>
              {query.isFetching ? "Hesaplanıyor..." : "Hesapla"}
            </Button>
            <Button type="button" variant="outline" size="lg" onClick={clearAll} aria-label="Temizle" className="min-h-[3.25rem] rounded-2xl px-4">
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </section>

      {/* ── Sonuç paneli ── */}
      <section ref={resultRef} className="min-w-0 scroll-mt-20" aria-live="polite">
        {query.isError && (
          <p role="alert" className="rounded-3xl border border-red-200 bg-red-50 p-5 text-sm font-medium text-red-700">
            Hesaplama şu an yapılamadı, lütfen biraz sonra tekrar dene.
          </p>
        )}

        {!result && !query.isError && (
          <div className="flex min-h-[16rem] flex-col items-center justify-center rounded-3xl border border-dashed border-forest/20 bg-sage/40 p-8 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-primary shadow-sm">
              <Flame className="h-7 w-7" />
            </span>
            <p className="mt-4 font-display text-lg font-bold text-foreground">Sonuçların burada görünecek</p>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              Değerleri girip <b>Hesapla</b>'ya bas: beş formülün sonucu, BKİ'n ve ideal kilon birkaç saniyede hazır.
            </p>
          </div>
        )}

        {result && submitted && (
          <div className="space-y-4">
            {/* Ana sonuç */}
            <div className="relative overflow-hidden rounded-3xl bg-forest p-6 text-forest-foreground sm:p-7">
              <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-lime/20 blur-3xl" />
              <p className="text-[11px] font-bold uppercase tracking-widest text-lime">
                {result.activityFactor === 1 ? "Bazal metabolizma (ortalama)" : "Günlük enerji ihtiyacı (ortalama)"}
              </p>
              <p className="mt-2 font-display text-6xl font-extrabold leading-none tracking-tight tabular sm:text-7xl">
                {kcal(result.averageKcal)}
                <span className="ml-2 text-xl font-bold text-lime sm:text-2xl">kcal</span>
              </p>
              <p className="mt-3 text-sm text-forest-foreground/75">
                Beş formülün ortalaması · aralık {kcal(minKcal)}–{kcal(maxKcal)} kcal · FA {fmt(result.activityFactor, 2)}
              </p>
            </div>

            {/* BKİ ve ideal kilo */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 rounded-3xl border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Vücut kitle indeksi</p>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", BMI_TONE[result.bmiCategory])}>
                    {BMR_BMI_CATEGORY_LABELS[result.bmiCategory]}
                  </span>
                </div>
                <p className="mt-1 font-display text-4xl font-extrabold tabular text-foreground">
                  {fmt(result.bmi, 1)} <span className="text-sm font-semibold text-muted-foreground">kg/m²</span>
                </p>
                <BmiGauge bmi={result.bmi} />
              </div>

              <div className="min-w-0 rounded-3xl border bg-card p-5">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <Target className="h-3.5 w-3.5" /> İdeal ağırlık
                </p>
                <p className="mt-1 font-display text-4xl font-extrabold tabular text-foreground">
                  {fmt(result.idealWeightKg, 1)} <span className="text-sm font-semibold text-muted-foreground">kg</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Sağlıklı aralık: {fmt(result.healthyWeightMinKg)}–{fmt(result.healthyWeightMaxKg)} kg
                </p>
                <button
                  type="button"
                  onClick={transferIdealWeight}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-sage px-3 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-sage/70"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> İdeal kiloyla yeniden hesapla
                </button>
              </div>
            </div>

            {/* Formül sonuçları */}
            <div className="rounded-3xl border bg-card p-5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Formül sonuçları</p>
              <ul className="mt-3 space-y-3.5">
                {result.formulas.map((formula) => {
                  const width = 38 + (maxKcal === minKcal ? 62 : ((formula.kcal - minKcal) / (maxKcal - minKcal)) * 62);
                  return (
                    <li key={formula.key} title={formula.basis}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-semibold text-foreground">{formula.label}</span>
                        <span className="font-display text-lg font-bold tabular text-foreground">
                          {kcal(formula.kcal)} <span className="text-xs font-semibold text-muted-foreground">kcal</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-gradient-to-r from-primary/70 to-primary" style={{ width: `${width}%` }} />
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{formula.basis}</p>
                    </li>
                  );
                })}
              </ul>
            </div>

            {!warningClosed && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="min-w-0 flex-1 leading-relaxed">
                  Hesap yalnızca girdiğin <b>kiloya</b> göre yapılır. İdeal kiloyla görmek için yukarıdaki{" "}
                  <b>"İdeal kiloyla yeniden hesapla"</b> düğmesini kullan.
                </p>
                <button type="button" aria-label="Uyarıyı kapat" onClick={() => setWarningClosed(true)} className="shrink-0 rounded-full p-1 hover:bg-amber-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Eylemler */}
            <div className="rounded-3xl bg-sage p-5">
              <p className="font-display text-lg font-bold leading-snug text-foreground">Bu sadece bir başlangıç tahmini</p>
              <p className="mt-1 text-sm text-foreground/75">
                Ücretsiz kaydol, değerlerini profilinde sakla ve kişiye özel hedefini onaylı bir diyetisyenle belirle.
              </p>
              <Button asChild size="lg" className="mt-4 h-12 w-full rounded-2xl text-base font-bold">
                <Link href="/kayit?rol=danisan">Ücretsiz kaydol</Link>
              </Button>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <Button variant="outline" className="h-11 rounded-2xl bg-card" onClick={copyResult}>
                  <Copy className="mr-2 h-4 w-4" /> Kopyala
                </Button>
                <Button variant="outline" className="h-11 rounded-2xl bg-card" onClick={shareImage}>
                  <Share2 className="mr-2 h-4 w-4" /> Görsel paylaş
                </Button>
              </div>
              {notice && (
                <p className="mt-3 flex items-center justify-between gap-2 text-xs font-semibold text-primary">
                  {notice}
                  <button type="button" aria-label="Kapat" onClick={() => setNotice(null)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </p>
              )}
            </div>

            <p className="px-1 text-xs leading-relaxed text-muted-foreground">
              Bu hesaplayıcı genel bilgi içindir, tıbbi tavsiye değildir. Hamilelik, emzirme, 18 yaş altı veya bir hastalığın varsa bir diyetisyenle doğrula.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
