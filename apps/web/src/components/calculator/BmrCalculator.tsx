"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Copy, Share2, X } from "lucide-react";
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
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ACTIVITY_PRESETS: Array<{ value: number; label: string }> = [
  { value: 1, label: "Bazal" },
  { value: 1.2, label: "Hareketsiz" },
  { value: 1.375, label: "Hafif" },
  { value: 1.55, label: "Orta" },
  { value: 1.725, label: "Aktif" },
  { value: 1.9, label: "Çok aktif" },
];

const BMI_TONE: Record<BmrBmiCategory, string> = {
  UNDERWEIGHT: "bg-sky-600 text-white",
  NORMAL: "bg-primary text-primary-foreground",
  OVERWEIGHT: "bg-amber-600 text-white",
  OBESE_1: "bg-orange-700 text-white",
  OBESE_2: "bg-red-700 text-white",
  OBESE_3: "bg-red-900 text-white",
};

const fmt = (value: number, digits = 1) => value.toLocaleString("tr-TR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-block rounded-full px-3.5 py-1 text-sm font-bold tabular", className)}>{children}</span>;
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[1fr_auto]">
      <span className="text-right text-sm font-semibold text-foreground/80">{label}</span>
      <div className="w-32">{children}</div>
    </div>
  );
}

const numberInput =
  "h-10 w-full rounded-lg border border-transparent bg-sage/60 px-3 text-center text-base font-bold tabular text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

function resultText(input: BmrCalculatorInput, result: BmrCalculatorResult): string {
  const lines = [
    `Dietisy BMH hesabı — ${input.gender === "MALE" ? "Erkek" : "Kadın"}, ${input.age} yaş, ${input.heightCm} cm, ${input.weightKg} kg, FA ${fmt(input.activityFactor, 2)}`,
    `BKİ: ${fmt(result.bmi, 2)} kg/m² (${BMR_BMI_CATEGORY_LABELS[result.bmiCategory]})`,
    `İdeal ağırlık: ${fmt(result.idealWeightKg, 2)} kg`,
    ...result.formulas.map((f) => `${f.label}: ${fmt(f.kcal)} kcal`),
    `Ortalama: ${fmt(result.averageKcal)} kcal`,
    "dietisy.com/kalori-hesaplama",
  ];
  return lines.join("\n");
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

  const query = trpc.calculator.bmr.useQuery(submitted as BmrCalculatorInput, {
    enabled: submitted !== null,
    staleTime: Infinity,
    retry: false,
  });
  const result = query.data;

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

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <Card className="rounded-3xl p-5 sm:p-6">
        <h2 className="text-lg font-bold text-foreground">BMH hesaplama</h2>
        <p className="mb-4 text-sm text-muted-foreground">Yaş, boy, kilo ve fiziksel aktivite düzeyi</p>
        <form onSubmit={onSubmit} className="space-y-4 border-t pt-5" aria-label="BMH hesaplayıcı">
          <FieldRow label="Yaş (yıl)">
            <input aria-label="Yaş" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} className={numberInput} placeholder="23" />
          </FieldRow>
          <FieldRow label="Boy (cm)">
            <input aria-label="Boy" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} className={numberInput} placeholder="167" />
          </FieldRow>
          <FieldRow label="Ağırlık (kg)">
            <input aria-label="Ağırlık" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className={numberInput} placeholder="70" />
          </FieldRow>
          <FieldRow label="FA katsayısı">
            <input
              aria-label="FA katsayısı"
              inputMode="decimal"
              value={String(factor).replace(".", ",")}
              onChange={(e) => {
                const value = Number(e.target.value.replace(",", "."));
                if (!Number.isNaN(value)) setFactor(Math.min(BMR_ACTIVITY_MAX, Math.max(BMR_ACTIVITY_MIN, value)));
              }}
              className={numberInput}
            />
          </FieldRow>

          <div>
            <input
              type="range"
              aria-label="Fiziksel aktivite katsayısı"
              min={BMR_ACTIVITY_MIN}
              max={BMR_ACTIVITY_MAX}
              step={0.05}
              value={factor}
              onChange={(e) => setFactor(Number(e.target.value))}
              className="w-full accent-primary"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ACTIVITY_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setFactor(preset.value)}
                  aria-pressed={factor === preset.value}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-semibold",
                    factor === preset.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/50",
                  )}
                >
                  {preset.value.toLocaleString("tr-TR")} · {preset.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">1,0 = yalnızca bazal metabolizma. Hareket arttıkça katsayı yükselir.</p>
          </div>

          <div className="flex items-center justify-center gap-3">
            <span className="text-sm font-semibold text-foreground/80">Cinsiyet</span>
            <div className="flex overflow-hidden rounded-full border" role="group" aria-label="Cinsiyet">
              {(["MALE", "FEMALE"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={gender === value}
                  onClick={() => setGender(value)}
                  className={cn("px-5 py-1.5 text-sm font-semibold", gender === value ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground")}
                >
                  {value === "MALE" ? "Erkek" : "Kadın"}
                </button>
              ))}
            </div>
          </div>

          <div className="text-center">
            <button type="button" onClick={clearAll} className="text-sm font-semibold text-destructive hover:underline">
              Temizle
            </button>
          </div>

          {formError && (
            <p role="alert" className="text-center text-sm font-medium text-destructive">
              {formError}
            </p>
          )}
          <Button type="submit" size="lg" className="h-12 w-full rounded-xl bg-forest text-base font-extrabold tracking-wide text-forest-foreground hover:bg-forest/90" disabled={query.isFetching}>
            {query.isFetching ? "HESAPLANIYOR..." : "HESAPLA"}
          </Button>
        </form>
      </Card>

      <Card className="rounded-3xl p-5 sm:p-6" aria-live="polite">
        <h2 className="text-lg font-bold text-foreground">Hesaplama çıktısı</h2>
        <p className="mb-4 text-sm text-muted-foreground">BKİ, ideal kilo ve BMH formül sonuçları</p>

        {query.isError && (
          <p role="alert" className="border-t pt-5 text-sm font-medium text-destructive">
            Hesaplama şu an yapılamadı, lütfen biraz sonra tekrar dene.
          </p>
        )}

        {!result && !query.isError && (
          <p className="border-t pt-6 text-sm text-muted-foreground">
            Değerleri girip <b>HESAPLA</b>'ya bas, beş formülün sonucu burada görünecek.
          </p>
        )}

        {result && submitted && (
          <div className="space-y-4 border-t pt-5">
            {!warningClosed && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-4 w-4" /> Önemli uyarı
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Hesap yalnızca <b>"Ağırlık"</b> alanındaki kiloya göre yapılır. İdeal kiloyla hesaplamak için ideal ağırlığın yanındaki <b>Aktar</b> düğmesine bas.
                </p>
                <button type="button" onClick={() => setWarningClosed(true)} className="mt-2 rounded-full border border-amber-400 px-3 py-1 text-xs font-semibold hover:bg-amber-100">
                  Anladım, kapat
                </button>
              </div>
            )}

            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="font-semibold text-foreground/80">BKİ</dt>
                <dd className="flex items-center gap-2">
                  <Pill className={BMI_TONE[result.bmiCategory]}>{fmt(result.bmi, 2)} kg/m²</Pill>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">{BMR_BMI_CATEGORY_LABELS[result.bmiCategory]}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="font-semibold text-foreground/80">İdeal ağırlık</dt>
                <dd className="flex items-center gap-2">
                  <Pill className="bg-primary text-primary-foreground">{fmt(result.idealWeightKg, 2)} kg</Pill>
                  <button
                    type="button"
                    onClick={transferIdealWeight}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-sage px-2.5 py-1 text-xs font-semibold text-primary hover:bg-sage/70"
                  >
                    <ArrowLeft className="h-3 w-3" /> Aktar
                  </button>
                </dd>
              </div>
              <p className="text-right text-xs text-muted-foreground">
                Sağlıklı aralık (BKİ 18,5–24,9): {fmt(result.healthyWeightMinKg)}–{fmt(result.healthyWeightMaxKg)} kg
              </p>
            </dl>

            <div className="space-y-2.5 border-t pt-4">
              {result.formulas.map((formula) => (
                <div key={formula.key} className="flex items-center justify-between gap-3" title={formula.basis}>
                  <span className="text-sm font-semibold text-foreground/80">{formula.label}:</span>
                  <Pill className="bg-primary text-primary-foreground">{fmt(formula.kcal)} kcal</Pill>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 border-t pt-4">
              <span className="text-sm font-extrabold text-foreground">Ortalama:</span>
              <Pill className="bg-forest text-lime">{fmt(result.averageKcal)} kcal</Pill>
            </div>
            <p className="text-xs text-muted-foreground">
              Değerler BMH × FA katsayısı ({fmt(result.activityFactor, 2)}). Formül adının üzerine gelince dayanağını görürsün.
            </p>

            <Button asChild size="lg" className="h-12 w-full rounded-xl text-base font-bold">
              <Link href="/kayit?rol=danisan">Kişiye özel hedef ve menü: ücretsiz kaydol</Link>
            </Button>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" className="rounded-xl" onClick={copyResult}>
                <Copy className="mr-2 h-4 w-4" /> Sonucu kopyala
              </Button>
              <Button variant="outline" className="rounded-xl" onClick={shareImage}>
                <Share2 className="mr-2 h-4 w-4" /> Görsel paylaş
              </Button>
            </div>
            {notice && (
              <p className="flex items-center justify-between text-xs text-primary">
                {notice}
                <button type="button" aria-label="Kapat" onClick={() => setNotice(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Bu hesaplayıcı genel bilgi içindir, tıbbi tavsiye değildir. Hamilelik, emzirme, 18 yaş altı veya bir hastalığın varsa bir diyetisyenle doğrula.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
