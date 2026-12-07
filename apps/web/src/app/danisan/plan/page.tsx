"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardList, Clock, Printer, Utensils } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { trpc } from "@/lib/trpc";
import { MEAL_TYPE_LABELS, TotalsBadge } from "@/components/diet-plans/diet-plan-ui";
import { EmptyState } from "@/components/EmptyState";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { UNIT_LABELS } from "@/components/tracking/tracking-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function DiyetlerimPage() {
  const plansQuery = trpc.dietPlans.list.useQuery({});
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  // Liste yeniden eskiye sıralı; aktif plan varsa o, yoksa en yeni plan varsayılan seçilir.
  const plans = plansQuery.data ?? [];
  const defaultPlanId = plans.find((plan) => plan.status === "ACTIVE")?.id ?? plans[0]?.id;
  const activePlanId = selectedPlanId ?? defaultPlanId;
  const planQuery = trpc.dietPlans.getById.useQuery({ id: activePlanId ?? "" }, { enabled: !!activePlanId });

  if (plansQuery.isLoading) {
    return <p className="text-muted-foreground">Yükleniyor...</p>;
  }

  if (plansQuery.isError) {
    return <QueryErrorNotice message={plansQuery.error.message} onRetry={() => plansQuery.refetch()} />;
  }

  if (!activePlanId) {
    return (
      <EmptyState
        title="Henüz size gönderilmiş bir diyet yok"
        description="Diyetisyeniniz bir plan hazırlayıp gönderdiğinde burada görünür ve size bildirim gelir."
      />
    );
  }

  if (planQuery.isError) {
    return <QueryErrorNotice message={planQuery.error.message} onRetry={() => planQuery.refetch()} />;
  }

  if (planQuery.isLoading || !planQuery.data) {
    return <p className="text-muted-foreground">Plan yükleniyor...</p>;
  }

  const plan = planQuery.data;

  return (
    <div>
      {plans.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {plans.map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={item.id === activePlanId ? "default" : "outline"}
              onClick={() => setSelectedPlanId(item.id)}
            >
              {item.title} {item.status === "ACTIVE" ? "(Aktif)" : "(Tamamlandı)"}
            </Button>
          ))}
        </div>
      )}

      <PageHeader
        icon={ClipboardList}
        title={plan.title}
        description={`${plan.startDate}${plan.endDate ? ` – ${plan.endDate}` : ""} · Hedef: ${plan.targetCalories ?? "-"} kcal`}
        actions={
          <>
            <Badge variant={plan.status === "ACTIVE" ? "success" : "secondary"}>
              {plan.status === "ACTIVE" ? "Aktif" : "Tamamlandı"}
            </Badge>
            <Button asChild variant="outline" size="sm" className="rounded-full">
              <Link href={`/diyet-yazdir/${plan.id}`}>
                <Printer className="mr-1.5 h-4 w-4" /> Yazdır / PDF
              </Link>
            </Button>
            <div className="rounded-xl border bg-background/80 px-3 py-2 text-right">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Plan toplamı</p>
              <TotalsBadge totals={plan.totals} />
            </div>
          </>
        }
      />

      {plan.days.map((day) => (
        <Card key={day.id} className="mb-5 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-3 text-xl font-bold text-foreground">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {day.dayNumber}
              </span>
              Gün {day.dayNumber}
            </h2>
            <TotalsBadge totals={day.totals} />
          </div>

          {day.meals.map((meal) => (
            <div key={meal.id} className="mb-3 rounded-xl border-l-4 border-primary/60 bg-muted/40 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-semibold text-foreground">
                  <Utensils className="h-4 w-4 text-primary" />
                  {MEAL_TYPE_LABELS[meal.mealType]}
                  {meal.plannedTime && (
                    <span className="flex items-center gap-1 text-sm font-normal text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      {meal.plannedTime}
                    </span>
                  )}
                </p>
                <TotalsBadge totals={meal.totals} />
              </div>
              {meal.note && (
                <p className="mb-1 rounded bg-accent px-2 py-1 text-xs text-foreground/90">
                  Diyetisyen notu: {meal.note}
                </p>
              )}
              <ul className="space-y-1 text-sm text-foreground/90">
                {meal.items.map((item) => (
                  <li key={item.id} className="flex justify-between">
                    <span>
                      {item.itemName} — {item.quantity} {UNIT_LABELS[item.unit]}
                    </span>
                    <span className="text-muted-foreground">{item.calories} kcal</span>
                  </li>
                ))}
              </ul>
              {meal.items.length === 0 && <p className="text-sm text-muted-foreground">Bu öğüne henüz besin eklenmedi.</p>}
            </div>
          ))}
        </Card>
      ))}
    </div>
  );
}
