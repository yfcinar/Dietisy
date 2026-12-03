"use client";

import { useEffect, useState } from "react";
import {
  PERSONAL_ESTIMATE_FIELD_LABELS,
  type ActivityLevel,
  type ClientProfile,
  type Gender,
  type PersonalEstimate,
  type PersonalEstimateField,
} from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const selectClass =
  "mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export const GENDER_LABELS: Record<Gender, string> = { FEMALE: "Kadın", MALE: "Erkek", OTHER: "Diğer / belirtmek istemiyorum" };

export const ACTIVITY_OPTIONS: Array<{ value: ActivityLevel; label: string; hint: string }> = [
  { value: "SEDENTARY", label: "Hareketsiz", hint: "masa başı, az yürüyüş, düzenli egzersiz yok" },
  { value: "LIGHT", label: "Hafif aktif", hint: "haftada 1-3 gün egzersiz" },
  { value: "MODERATE", label: "Orta aktif", hint: "haftada 3-5 gün egzersiz" },
  { value: "ACTIVE", label: "Aktif", hint: "haftada 6-7 gün egzersiz" },
  { value: "VERY_ACTIVE", label: "Çok aktif", hint: "günde iki antrenman veya ağır fiziksel iş" },
];

const REQUIRED: PersonalEstimateField[] = ["birthDate", "heightCm", "weightKg"];

function todayLocal(): string {
  return new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, yerel saat
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

interface Props {
  estimate: PersonalEstimate;
  profile: ClientProfile;
}

// 1. adım: hesap için gereken bilgiler. Eksik olanlar burada toplanır; kaydedilince sonuçlar yenilenir.
export function EstimateProfileStep({ estimate, profile }: Props) {
  const utils = trpc.useUtils();
  const missingRequired = REQUIRED.filter((field) => {
    if (field === "birthDate") return !profile.birthDate;
    if (field === "heightCm") return profile.heightCm === null;
    return estimate.inputs === null && profile.currentWeightKg === null; // kilo: profil veya ölçüm
  });
  const weightKg = estimate.inputs?.weightKg ?? profile.currentWeightKg;

  const [editing, setEditing] = useState(false);
  const [birthDate, setBirthDate] = useState(profile.birthDate ?? "");
  const [gender, setGender] = useState<Gender | "">(profile.gender ?? "");
  const [height, setHeight] = useState(profile.heightCm !== null ? String(profile.heightCm) : "");
  const [weight, setWeight] = useState(weightKg !== null ? String(weightKg) : "");
  const [activity, setActivity] = useState<ActivityLevel | "">(profile.activityLevel ?? "");
  const [error, setError] = useState<string | null>(null);

  // Profil/ölçüm dışarıdan değişince (kayıt sonrası) formu senkronla.
  useEffect(() => {
    setBirthDate(profile.birthDate ?? "");
    setGender(profile.gender ?? "");
    setHeight(profile.heightCm !== null ? String(profile.heightCm) : "");
    setWeight(weightKg !== null ? String(weightKg) : "");
    setActivity(profile.activityLevel ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.birthDate, profile.gender, profile.heightCm, profile.activityLevel, weightKg]);

  const open = editing || missingRequired.length > 0;

  const addLogMutation = trpc.progress.addLog.useMutation();
  const updateMutation = trpc.clients.updateProfile.useMutation();
  const saving = updateMutation.isLoading || addLogMutation.isLoading;

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const heightNum = Number(height);
    const weightNum = Number(weight);
    if (!birthDate) return setError("Doğum tarihinizi girin.");
    if (!(heightNum >= 100 && heightNum <= 250)) return setError("Boyunuz 100-250 cm arasında olmalı.");
    if (!(weightNum >= 25 && weightNum <= 400)) return setError("Kilonuz 25-400 kg arasında olmalı.");

    try {
      await updateMutation.mutateAsync({
        birthDate,
        heightCm: heightNum,
        currentWeightKg: weightNum,
        ...(gender ? { gender } : {}),
        ...(activity ? { activityLevel: activity } : {}),
      });
      // Kilo değiştiyse bugünün ölçümü olarak kaydedilir (hesap en son ölçümü kullanır; diyetisyen de görür).
      if (weightKg === null || Math.abs(weightNum - weightKg) > 0.001) {
        await addLogMutation.mutateAsync({ logDate: todayLocal(), weightKg: weightNum });
      }
      await Promise.all([
        utils.clients.personalEstimate.invalidate(),
        utils.clients.getProfile.invalidate(),
        utils.progress.list.invalidate(),
      ]);
      setEditing(false);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const row = (label: string, value: string | null, field?: PersonalEstimateField, optionalNote?: string) => (
    <div key={label} className="flex items-center justify-between gap-2 border-b py-2 text-sm last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      {value ? (
        <span className="font-medium text-foreground">{value}</span>
      ) : field && REQUIRED.includes(field) ? (
        <Badge variant="destructive">Eksik</Badge>
      ) : (
        <span className="text-muted-foreground">{optionalNote ?? "Belirtilmedi"}</span>
      )}
    </div>
  );

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-foreground">1 · Bilgilerin</h2>
          <p className="text-sm text-muted-foreground">
            Hesaplar bu bilgilerle yapılır.{" "}
            {missingRequired.length > 0
              ? `Eksik olanları (${missingRequired.map((f) => PERSONAL_ESTIMATE_FIELD_LABELS[f]).join(", ")}) aşağıdan tamamla.`
              : "Yanlış bir şey varsa düzenle; sonuçlar anında güncellenir."}
          </p>
        </div>
        {!open && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            Düzenle
          </Button>
        )}
      </div>

      {!open && (
        <div>
          {row("Doğum tarihi", profile.birthDate ? `${formatDate(profile.birthDate)} (${estimate.inputs?.ageYears ?? "-"} yaş)` : null, "birthDate")}
          {row("Cinsiyet", profile.gender ? GENDER_LABELS[profile.gender] : null, "gender", "Belirtilmedi (kadın/erkek ortalaması kullanılır)")}
          {row("Boy", profile.heightCm !== null ? `${profile.heightCm} cm` : null, "heightCm")}
          {row(
            "Kilo",
            weightKg !== null
              ? `${weightKg} kg${estimate.inputs?.weightSource === "PROGRESS_LOG" && estimate.inputs.weightDate ? ` · son ölçüm, ${formatDate(estimate.inputs.weightDate)}` : ""}`
              : null,
            "weightKg",
          )}
          {row(
            "Aktivite düzeyi",
            profile.activityLevel ? (ACTIVITY_OPTIONS.find((o) => o.value === profile.activityLevel)?.label ?? null) : null,
            "activityLevel",
            "Belirtilmedi (hafif aktif varsayılır)",
          )}
        </div>
      )}

      {open && (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="est-birth">Doğum tarihi *</Label>
              <Input id="est-birth" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="est-gender">Cinsiyet</Label>
              <select id="est-gender" className={selectClass} value={gender} onChange={(e) => setGender(e.target.value as Gender | "")}>
                <option value="">Seçiniz</option>
                {(Object.keys(GENDER_LABELS) as Gender[]).map((value) => (
                  <option key={value} value={value}>
                    {GENDER_LABELS[value]}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">Bazal metabolizma formülü cinsiyete göre değişir.</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="est-height">Boy (cm) *</Label>
              <Input id="est-height" type="number" min="100" max="250" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="est-weight">Şu anki kilo (kg) *</Label>
              <Input id="est-weight" type="number" min="25" max="400" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} />
              <p className="text-xs text-muted-foreground">Değiştirirsen bugünün ölçümü olarak kaydedilir; diyetisyenin de görür.</p>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="est-activity">Aktivite düzeyi</Label>
            <select id="est-activity" className={selectClass} value={activity} onChange={(e) => setActivity(e.target.value as ActivityLevel | "")}>
              <option value="">Seçiniz</option>
              {ACTIVITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} — {option.hint}
                </option>
              ))}
            </select>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Kaydediliyor..." : "Kaydet ve hesapla"}
            </Button>
            {editing && missingRequired.length === 0 && (
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                Vazgeç
              </Button>
            )}
          </div>
        </form>
      )}
    </Card>
  );
}
