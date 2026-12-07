"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { NUTRIENT_STATUS_LABELS, type NutrientAnalysisRow, type NutrientStatus } from "@dietisy/shared";
import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const STATUS_TONE: Record<NutrientStatus, { bar: string; text: string }> = {
  LOW: { bar: "bg-red-500", text: "text-red-700" },
  BORDERLINE: { bar: "bg-amber-500", text: "text-amber-700" },
  OK: { bar: "bg-primary", text: "text-primary" },
  HIGH: { bar: "bg-red-600", text: "text-red-700" },
  NO_DATA: { bar: "bg-muted", text: "text-muted-foreground" },
};

const num = (value: number) => value.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

// Besin satırları: miktar, referans ve yüzde çubuğu. Yazdırmada da kullanılır (compact).
export function NutrientTable({ rows, compact = false }: { rows: NutrientAnalysisRow[]; compact?: boolean }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b text-left text-xs uppercase text-muted-foreground">
          <th className="py-1.5 pr-2 font-semibold">Besin öğesi</th>
          <th className="py-1.5 pr-2 text-right font-semibold">Alınan</th>
          <th className="py-1.5 pr-2 text-right font-semibold">Referans</th>
          <th className="py-1.5 font-semibold">Karşılama</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const tone = STATUS_TONE[row.status];
          return (
            <tr key={row.key} className="border-b border-border/60 last:border-0">
              <td className={cn("pr-2 font-medium", compact ? "py-1" : "py-1.5")}>{row.label}</td>
              <td className="tabular pr-2 text-right">
                {num(row.amount)} <span className="text-xs text-muted-foreground">{row.unit}</span>
              </td>
              <td className="tabular pr-2 text-right text-muted-foreground">
                {row.kind === "MAX" ? "≤ " : ""}
                {num(row.reference)}
              </td>
              <td className="min-w-[10rem]">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", tone.bar)} style={{ width: `${Math.min(100, row.percent)}%` }} />
                  </div>
                  <span className={cn("tabular w-40 shrink-0 whitespace-nowrap text-xs font-semibold", tone.text)}>
                    {row.status === "NO_DATA" ? "—" : `%${row.percent}`} {row.status !== "NO_DATA" && row.status !== "OK" ? `· ${NUTRIENT_STATUS_LABELS[row.status]}` : ""}
                  </span>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function referenceText(reference: { gender: "MALE" | "FEMALE"; ageYears: number; source: "CLIENT" | "INPUT" | "DEFAULT" }) {
  const who = `${reference.ageYears} yaş ${reference.gender === "MALE" ? "erkek" : "kadın"}`;
  return reference.source === "CLIENT" ? `Referans: ${who} (danışan profilinden)` : `Referans: ${who}`;
}

// Diyetisyen için mikro besin analiz kartı: günlük ortalama ve gün gün vitamin/mineral karşılama.
export function PlanNutrientAnalysisCard({ planId }: { planId: string }) {
  const [gender, setGender] = useState<"MALE" | "FEMALE" | undefined>();
  const [age, setAge] = useState("");
  const [selected, setSelected] = useState<"AVG" | number>("AVG");

  const parsedAge = Number(age);
  const analysis = trpc.dietPlans.analysis.useQuery({
    dietPlanId: planId,
    gender,
    ageYears: Number.isInteger(parsedAge) && parsedAge >= 14 && parsedAge <= 100 ? parsedAge : undefined,
  });

  if (analysis.isLoading) return <Card className="rounded-3xl p-5 text-sm text-muted-foreground">Analiz hazırlanıyor...</Card>;
  if (analysis.isError || !analysis.data) return null;

  const data = analysis.data;
  const filledDays = data.days.filter((d) => d.itemCount > 0);
  if (filledDays.length === 0) return null;

  const day = selected === "AVG" ? null : data.days.find((d) => d.dayNumber === selected);
  const rows = day ? day.nutrients : data.average;
  const missing = day ? day.itemCount - day.coveredItemCount : filledDays.reduce((s, d) => s + d.itemCount - d.coveredItemCount, 0);

  return (
    <Card className="space-y-4 rounded-3xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
            <FlaskConical className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-foreground">Mikro besin analizi</h2>
            <p className="text-sm text-muted-foreground">Vitamin ve mineral alımı, yaş ve cinsiyete göre referans alımla karşılaştırılır.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">{referenceText(data.reference)}</span>
          {data.reference.source !== "CLIENT" && (
            <>
              <select
                value={gender ?? data.reference.gender}
                onChange={(e) => setGender(e.target.value as "MALE" | "FEMALE")}
                aria-label="Referans cinsiyet"
                className="h-8 rounded-md border bg-background px-2 text-sm"
              >
                <option value="FEMALE">Kadın</option>
                <option value="MALE">Erkek</option>
              </select>
              <input
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="yaş"
                inputMode="numeric"
                aria-label="Referans yaş"
                className="h-8 w-16 rounded-md border bg-background px-2 text-center text-sm"
              />
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Analiz günü">
        <button
          type="button"
          role="tab"
          aria-selected={selected === "AVG"}
          onClick={() => setSelected("AVG")}
          className={cn("rounded-full border px-3 py-1 text-xs font-semibold", selected === "AVG" ? "border-primary bg-primary text-primary-foreground" : "bg-card")}
        >
          Günlük ortalama
        </button>
        {data.days.map((d) => (
          <button
            key={d.dayNumber}
            type="button"
            role="tab"
            aria-selected={selected === d.dayNumber}
            disabled={d.itemCount === 0}
            onClick={() => setSelected(d.dayNumber)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-40",
              selected === d.dayNumber ? "border-primary bg-primary text-primary-foreground" : "bg-card",
            )}
          >
            Gün {d.dayNumber}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <NutrientTable rows={rows} />
      </div>

      {missing > 0 && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {missing} kalemde mikro besin verisi yok (veritabanında değeri girilmemiş ya da tarif malzemesi eksik); bu kalemler hesaba katılamadığı için bazı değerler
          gerçekte olduğundan düşük görünebilir.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Referanslar: IOM/NASEM DRI (RDA; K vitamini ve potasyum için AI), sodyum için DSÖ üst sınırı (&lt; 2000 mg). Sağlıklı bireyler için genel değerlerdir;
        hastalık, hamilelik, emzirme veya özel durumlarda ihtiyaç değişir. Klinik karar yerine geçmez.
      </p>
    </Card>
  );
}
