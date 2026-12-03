"use client";

import { EVIDENCE_LEVEL_LABELS, type EvidenceLevel, type PersonalEstimate } from "@fit-sihirbaz/shared";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const EVIDENCE_BADGE: Record<EvidenceLevel, "success" | "secondary" | "warning"> = {
  VALIDATED: "success",
  GUIDELINE: "secondary",
  RULE_OF_THUMB: "warning",
};

// Hesabın adım adım dökümü: kişinin kendi sayıları, kanıt düzeyi ve dayanak. Hangi adımın ne kadar
// sağlam olduğu açıkça söylenir; hiçbir değer "kesin" diye sunulmaz.
export function EstimateSteps({ steps }: { steps: PersonalEstimate["steps"] }) {
  if (steps.length === 0) return null;
  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Nasıl hesapladık? Ne kadar güvenilir?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Her adım senin sayılarınla yazıldı. Hepsi aynı kesinlikte değil: bazıları ölçümle doğrulanmış denklemlere, bazıları
          resmi kurum önerilerine, bazıları ise yaygın pratik kurallara dayanır. Sonuçlar kişiye özel bir başlangıç tahminidir;
          2-3 hafta uygulayıp kilo değişimine göre diyetisyeninle ayarlaman gerekir.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {(Object.keys(EVIDENCE_LEVEL_LABELS) as EvidenceLevel[]).map((level) => (
            <Badge key={level} variant={EVIDENCE_BADGE[level]}>
              {EVIDENCE_LEVEL_LABELS[level]}
            </Badge>
          ))}
        </div>
      </div>

      <ol className="space-y-4">
        {steps.map((step, index) => (
          <li key={step.key} className="rounded-md border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-foreground">
                {index + 1}. {step.title}
              </p>
              <Badge variant={EVIDENCE_BADGE[step.evidence]}>{EVIDENCE_LEVEL_LABELS[step.evidence]}</Badge>
            </div>
            <p className="mt-2 rounded bg-muted/50 px-2 py-1.5 font-mono text-xs text-foreground">{step.formula}</p>
            <p className="mt-2 text-xs text-muted-foreground">{step.basis}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
