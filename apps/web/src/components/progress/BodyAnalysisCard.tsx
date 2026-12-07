"use client";

import { Activity } from "lucide-react";
import {
  BODY_FAT_CATEGORY_LABELS,
  BODY_RISK_LABELS,
  type BodyAnalysis,
  type BodyRisk,
} from "@dietisy/shared";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const BMI_LABELS = { UNDERWEIGHT: "Zayıf", NORMAL: "Normal", OVERWEIGHT: "Kilolu", OBESE: "Obez" } as const;
const MISSING_LABELS: Record<BodyAnalysis["missing"][number], string> = {
  heightCm: "boy",
  gender: "cinsiyet",
  birthDate: "doğum tarihi",
  weightKg: "kilo ölçümü",
};

const riskVariant = (risk: BodyRisk | null) => (risk === "HIGH" ? "destructive" : risk === "INCREASED" ? "warning" : "success");
const n = (value: number, digits = 1) => value.toLocaleString("tr-TR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signed = (value: number) => `${value > 0 ? "+" : ""}${n(value)}`;
const dateText = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });

function Metric({ label, value, note, badge }: { label: string; value: string; note?: string; badge?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tabular text-foreground">{value}</p>
      {badge && <div className="mt-1">{badge}</div>}
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

// Vücut analizi raporu: son ölçümlerden BKİ, bel/kalça, bel/boy, yağ oranı ve ilk ölçümden bu yana değişim.
export function BodyAnalysisCard({ clientId }: { clientId?: string }) {
  const query = trpc.progress.bodyAnalysis.useQuery({ clientId });
  if (query.isLoading || !query.data) return null;
  const a = query.data;

  if (!a.ready) {
    return (
      <Card className="mb-6 rounded-3xl p-5 text-sm text-muted-foreground">
        <p className="font-bold text-foreground">Vücut analizi</p>
        <p className="mt-1">
          Rapor için şunlar gerekli: {a.missing.map((m) => MISSING_LABELS[m]).join(", ")}. Profil ve ölçüm kayıtlarından tamamlanınca burada görünür.
        </p>
      </Card>
    );
  }

  const ch = a.changes;
  return (
    <Card className="mb-6 space-y-4 rounded-3xl p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
          <Activity className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-lg font-bold text-foreground">Vücut analizi</h2>
          <p className="text-sm text-muted-foreground">
            Son ölçümlere göre ({a.measurementCount} kayıt){a.weight ? `, son kilo: ${dateText(a.weight.date)}` : ""}.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Vücut kitle indeksi"
          value={a.bmi !== null ? n(a.bmi) : "—"}
          badge={a.bmiCategory ? <Badge variant={a.bmiCategory === "NORMAL" ? "success" : "warning"}>{BMI_LABELS[a.bmiCategory]}</Badge> : undefined}
          note={a.bmiCategory === null ? "18 yaş altında sınıf verilmez" : undefined}
        />
        {a.waist && (
          <Metric
            label="Bel çevresi"
            value={`${n(a.waist.value)} cm`}
            badge={a.waistRisk ? <Badge variant={riskVariant(a.waistRisk)}>{BODY_RISK_LABELS[a.waistRisk]}</Badge> : undefined}
            note={`Bel/boy: ${a.waistToHeightRatio !== null ? n(a.waistToHeightRatio, 2) : "—"} (0,5 üstü risk)`}
          />
        )}
        {a.waistHipRatio !== null && (
          <Metric
            label="Bel/kalça oranı"
            value={n(a.waistHipRatio, 2)}
            badge={a.waistHipRisk ? <Badge variant={a.waistHipRisk === "HIGH" ? "destructive" : "success"}>{a.waistHipRisk === "HIGH" ? "Yüksek" : "Normal"}</Badge> : undefined}
            note={`DSÖ sınırı: ${a.gender === "MALE" ? "0,90" : "0,85"}`}
          />
        )}
        {a.bodyFat && (
          <Metric
            label="Vücut yağ oranı"
            value={`%${n(a.bodyFat.value)}`}
            badge={a.bodyFatCategory ? <Badge variant="secondary">{BODY_FAT_CATEGORY_LABELS[a.bodyFatCategory]}</Badge> : undefined}
            note={a.fatMassKg !== null && a.leanMassKg !== null ? `Yağ ${n(a.fatMassKg)} kg · Yağsız ${n(a.leanMassKg)} kg` : undefined}
          />
        )}
      </div>

      {ch.fromDate && (
        <p className="text-sm text-foreground/90">
          <b>{dateText(ch.fromDate)}</b> tarihli ilk ölçümden bu yana:
          {ch.weightKg !== null && <> kilo <b className="tabular">{signed(ch.weightKg)} kg</b></>}
          {ch.waistCm !== null && <>, bel <b className="tabular">{signed(ch.waistCm)} cm</b></>}
          {ch.bodyFatPercent !== null && <>, yağ oranı <b className="tabular">{signed(ch.bodyFatPercent)} puan</b></>}.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Sınıflar DSÖ (BKİ, bel çevresi, bel/kalça) ve ACE (yağ oranı) kesim değerlerine dayanır; tarama amaçlıdır, tanı yerine geçmez. BKİ kas kütlesini ayırt etmez.
      </p>
    </Card>
  );
}
