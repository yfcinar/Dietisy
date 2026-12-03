"use client";

import { useEffect, useState } from "react";
import type { ClientProfile, Goal, PersonalEstimate } from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const GOAL_OPTIONS: Array<{ goal: Goal; title: string; description: string }> = [
  { goal: "WEIGHT_LOSS", title: "Kilo vermek", description: "Kontrollü kalori açığı, kası korumak için yüksek protein" },
  { goal: "MAINTENANCE", title: "Kilomu korumak", description: "Harcadığın kadar enerji almak" },
  { goal: "WEIGHT_GAIN", title: "Kilo almak", description: "Kontrollü kalori fazlası" },
  { goal: "MUSCLE_GAIN", title: "Kas kazanmak", description: "Küçük kalori fazlası ve en yüksek protein" },
  { goal: "MEDICAL", title: "Tıbbi bir nedenim var", description: "Hedefi diyetisyenin belirler; burada ayarlama yapılmaz" },
];

const GOALS_WITH_TARGET_WEIGHT: Goal[] = ["WEIGHT_LOSS", "WEIGHT_GAIN", "MUSCLE_GAIN"];

function fmt(value: number): string {
  return String(value).replace(".", ",");
}

interface Props {
  estimate: PersonalEstimate;
  profile: ClientProfile;
}

// 2. adım: "Kilo vermek mi, almak mı?" sorusu. Önce BMI'ye dayalı gerekçeli öneri, sonra her seçeneğin
// somut sonucu gösterilir; kullanıcı seçer, hedef kilosunu girer.
export function EstimateGoalStep({ estimate, profile }: Props) {
  const utils = trpc.useUtils();
  const [target, setTarget] = useState(profile.targetWeightKg !== null ? String(profile.targetWeightKg) : "");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setTarget(profile.targetWeightKg !== null ? String(profile.targetWeightKg) : "");
  }, [profile.targetWeightKg]);

  const updateMutation = trpc.clients.updateProfile.useMutation({
    onSuccess: async () => {
      setError(null);
      await Promise.all([utils.clients.personalEstimate.invalidate(), utils.clients.getProfile.invalidate()]);
    },
    onError: (err) => setError(err.message),
  });

  if (!estimate.ready || !estimate.goalAdvice) {
    return (
      <Card className="space-y-1 p-5 opacity-70">
        <h2 className="text-lg font-semibold text-foreground">2 · Hedefin</h2>
        <p className="text-sm text-muted-foreground">Önce yukarıdaki bilgileri tamamla; ardından “kilo vermek mi, almak mı?” sorusuna birlikte bakacağız.</p>
      </Card>
    );
  }

  const advice = estimate.goalAdvice;
  const chosen = profile.goal; // null: kullanıcı henüz seçmedi (sonuçlar "koruma" varsayımıyla hesaplanır)
  const previewOf = (goal: Goal) => estimate.goalPreviews.find((preview) => preview.goal === goal);
  const body = estimate.body;
  const needsTarget = chosen !== null && GOALS_WITH_TARGET_WEIGHT.includes(chosen);
  const targetNum = Number(target);

  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">2 · Hedefin: kilo vermek mi, almak mı?</h2>
        <p className="text-sm text-muted-foreground">Önce verilerine bakıyoruz, sonra seçimi sen yapıyorsun.</p>
      </div>

      <div className="rounded-md bg-accent px-4 py-3 text-sm text-foreground">
        <p className="font-medium">Verilerine göre önerimiz</p>
        <p className="mt-1">{advice.reason}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {GOAL_OPTIONS.map((option) => {
          const preview = previewOf(option.goal);
          const selected = chosen === option.goal;
          const suggested = advice.suggestedGoal === option.goal;
          return (
            <button
              key={option.goal}
              type="button"
              data-testid={`goal-${option.goal}`}
              disabled={updateMutation.isLoading}
              onClick={() => updateMutation.mutate({ goal: option.goal })}
              className={cn(
                "rounded-md border p-3 text-left transition hover:bg-muted/50",
                selected && "border-primary bg-primary/5 ring-1 ring-primary",
              )}
            >
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-foreground">{option.title}</span>
                {suggested && <Badge variant="success">Önerilen</Badge>}
                {selected && <Badge>Seçtiğin</Badge>}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{option.description}</span>
              {preview && option.goal !== "MEDICAL" && (
                <span className="mt-2 block text-sm text-foreground">
                  {preview.targetCalories} kcal/gün
                  {preview.weeklyChangeKg !== null
                    ? ` · yaklaşık ${preview.weeklyChangeKg > 0 ? "+" : ""}${fmt(preview.weeklyChangeKg)} kg/hafta`
                    : " · kilo değişimi hedeflenmez"}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {chosen === null && (
        <p className="text-sm text-muted-foreground">Henüz seçim yapmadın; aşağıdaki sonuçlar şimdilik “kilo koruma” varsayımıyla hesaplandı.</p>
      )}

      {needsTarget && (
        <form
          className="space-y-2 rounded-md border p-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!(targetNum >= 25 && targetNum <= 400)) return setError("Hedef kilo 25-400 kg arasında olmalı.");
            updateMutation.mutate({ targetWeightKg: targetNum });
          }}
        >
          <Label htmlFor="est-target">Hedef kilon (kg)</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="est-target"
              type="number"
              step="0.1"
              className="w-32"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            />
            <Button type="submit" size="sm" disabled={updateMutation.isLoading || !target}>
              Kaydet
            </Button>
          </div>
          {body?.healthyWeightMinKg != null && body.healthyWeightMaxKg != null && (
            <p className="text-xs text-muted-foreground">
              Boyuna göre sağlıklı aralık: {fmt(body.healthyWeightMinKg)}–{fmt(body.healthyWeightMaxKg)} kg. Hedefini bu aralıkta seçmen önerilir.
            </p>
          )}
        </form>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </Card>
  );
}
