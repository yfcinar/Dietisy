"use client";

import { useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import type { DietPlanDetail, MealType } from "@fit-sihirbaz/shared";
import { MEAL_TYPE_LABELS, formatAmount } from "./diet-plan-ui";
import { MacroCells, SheetAddRow, SheetItemRow, SheetMealHeader } from "./SheetParts";

interface Props {
  plan: DietPlanDetail;
  // Taslakta silme/ekleme serbest; gönderilmiş planda yalnızca miktar düzenlenir.
  isDraft: boolean;
  onChanged: () => void;
}

const SUMMARY = "summary" as const;

// Günün kalorisinin hedefe göre sapması: ±%5 içinde yeşil, ±%15 içinde nötr, aşırı sapmada uyarı rengi.
function TargetDelta({ calories, target }: { calories: number; target: number | null }) {
  if (!target || calories <= 0) return <span className="text-muted-foreground">—</span>;
  const diff = Math.round(calories - target);
  const ratio = Math.abs(diff) / target;
  const tone = ratio <= 0.05 ? "text-primary" : ratio <= 0.15 ? "text-foreground" : "text-destructive";
  return (
    <span className={`font-medium ${tone}`}>
      {diff === 0 ? "Hedefte" : `${diff > 0 ? "+" : ""}${diff} kcal`}
    </span>
  );
}

// Makro dağılımı: enerjinin yüzde kaçı protein (4 kcal/g), karbonhidrat (4 kcal/g), yağ (9 kcal/g).
function MacroShare({ protein, carbs, fat }: { protein: number; carbs: number; fat: number }) {
  const energy = protein * 4 + carbs * 4 + fat * 9;
  if (energy <= 0) return null;
  const parts = [
    { label: "Protein", pct: (protein * 4 * 100) / energy, color: "bg-forest" },
    { label: "Karbonhidrat", pct: (carbs * 4 * 100) / energy, color: "bg-primary/60" },
    { label: "Yağ", pct: (fat * 9 * 100) / energy, color: "bg-lime" },
  ];
  return (
    <div className="min-w-[14rem]">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        {parts.map((part) => (
          <div key={part.label} className={part.color} style={{ width: `${part.pct}%` }} title={`${part.label} %${Math.round(part.pct)}`} />
        ))}
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {parts.map((part) => `${part.label[0]} %${Math.round(part.pct)}`).join(" · ")}
      </p>
    </div>
  );
}

const HEAD = "px-2 py-2 text-[11px] font-bold uppercase tracking-wider text-forest/70";

export function PlanSheet({ plan, isDraft, onChanged }: Props) {
  const [selected, setSelected] = useState<string>(SUMMARY);
  // Seçili sekme listede yoksa (silindi ya da yeni gün henüz yüklenmedi) ilk güne düşer; özet yalnızca 2+ günde var.
  const active =
    plan.days.some((d) => d.id === selected) || (selected === SUMMARY && plan.days.length > 1)
      ? selected
      : (plan.days[0]?.id ?? SUMMARY);
  const setActive = setSelected;

  const addDay = trpc.dietPlans.addDay.useMutation({
    onSuccess: (day) => {
      onChanged();
      setActive(day.id);
    },
  });
  const copyDay = trpc.dietPlans.copyDay.useMutation({
    onSuccess: (day) => {
      onChanged();
      setActive(day.id);
    },
  });
  const removeDay = trpc.dietPlans.removeDay.useMutation({ onSuccess: onChanged });
  const addMeal = trpc.dietPlans.addMeal.useMutation({ onSuccess: onChanged });

  const day = plan.days.find((d) => d.id === active);
  const usedTypes = new Set(day?.meals.map((m) => m.mealType));

  return (
    <div className="overflow-hidden rounded-3xl border border-forest/10 bg-card shadow-sm">
      {/* Sekmeler: Özet + her gün (Excel sayfa sekmeleri gibi) */}
      <div className="flex flex-wrap items-center gap-1 border-b bg-muted/50 px-3 pt-2">
        {plan.days.length > 1 && (
          <button
            type="button"
            onClick={() => setActive(SUMMARY)}
            className={`rounded-t-xl px-4 py-2 text-sm font-semibold transition ${
              active === SUMMARY ? "bg-card text-forest shadow-[0_1px_0_hsl(var(--card))]" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Özet
          </button>
        )}
        {plan.days.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setActive(d.id)}
            className={`rounded-t-xl px-4 py-2 text-sm font-semibold transition ${
              active === d.id ? "bg-card text-forest shadow-[0_1px_0_hsl(var(--card))]" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Gün {d.dayNumber}
          </button>
        ))}
        <button
          type="button"
          data-testid="add-day-button"
          disabled={addDay.isLoading}
          onClick={() =>
            addDay.mutate({
              dietPlanId: plan.id,
              dayNumber: Math.max(0, ...plan.days.map((d) => d.dayNumber)) + 1,
            })
          }
          className="mb-1 ml-1 flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold text-primary hover:bg-accent"
        >
          <Plus className="h-4 w-4" /> Gün ekle
        </button>
      </div>

      {plan.days.length === 0 && (
        <p className="px-6 py-12 text-center text-muted-foreground">
          Plan henüz boş. Yukarıdan <span className="font-semibold text-foreground">Gün ekle</span> ile başlayın.
        </p>
      )}

      {/* Özet sayfası: tüm günler tek tabloda */}
      {active === SUMMARY && plan.days.length > 1 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-sage/40">
                <th className={`${HEAD} text-left`}>Gün</th>
                <th className={`${HEAD} text-right`}>Öğün</th>
                <th className={`${HEAD} text-right`}>kcal</th>
                <th className={`${HEAD} text-right`}>Protein g</th>
                <th className={`${HEAD} text-right`}>Karb. g</th>
                <th className={`${HEAD} text-right`}>Yağ g</th>
                <th className={`${HEAD} text-right`}>Hedefe göre</th>
              </tr>
            </thead>
            <tbody>
              {plan.days.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => setActive(d.id)}
                  className="cursor-pointer border-b border-border/70 transition-colors hover:bg-accent/40"
                >
                  <td className="px-2 py-2 text-left font-medium">Gün {d.dayNumber}</td>
                  <td className="px-2 py-2 text-right tabular text-foreground/80">{d.meals.length}</td>
                  <MacroCells totals={d.totals} />
                  <td className="px-2 py-2 text-right tabular">
                    <TargetDelta calories={d.totals.calories} target={plan.targetCalories} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-sage/40 font-semibold">
                <td className="px-2 py-2 text-left">Günlük ortalama</td>
                <td />
                <MacroCells
                  bold
                  totals={{
                    calories: plan.totals.calories / plan.days.length,
                    protein: plan.totals.protein / plan.days.length,
                    carbs: plan.totals.carbs / plan.days.length,
                    fat: plan.totals.fat / plan.days.length,
                  }}
                />
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Gün sayfası */}
      {day && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-sm">
            <p className="text-muted-foreground">
              Miktar hücresine tıklayıp yazın; <kbd className="rounded border bg-muted px-1">Enter</kbd> sonraki hücreye geçer.
            </p>
            {isDraft && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={copyDay.isLoading}
                  onClick={() => copyDay.mutate({ dietPlanDayId: day.id })}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1 font-medium text-primary hover:bg-accent"
                >
                  <Copy className="h-4 w-4" /> Günü kopyala
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Gün ${day.dayNumber} ve içindeki tüm öğünler silinsin mi?`)) {
                      removeDay.mutate({ dietPlanDayId: day.id });
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1 font-medium text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" /> Günü sil
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="border-b bg-card">
                  <th className={`${HEAD} w-[44%] text-left`}>Öğün / Besin</th>
                  <th className={`${HEAD} text-right`}>Miktar</th>
                  <th className={`${HEAD} text-left`}>Birim</th>
                  <th className={`${HEAD} text-right`}>kcal</th>
                  <th className={`${HEAD} text-right`}>Protein g</th>
                  <th className={`${HEAD} text-right`}>Karb. g</th>
                  <th className={`${HEAD} text-right`}>Yağ g</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {day.meals.map((meal) => (
                  <MealBlock key={meal.id} meal={meal} isDraft={isDraft} onChanged={onChanged} />
                ))}
                {day.meals.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-muted-foreground">
                      Bu günde öğün yok. Aşağıdan bir öğün ekleyin.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-forest/20 bg-forest text-forest-foreground">
                  <td colSpan={3} className="px-3 py-2.5">
                    <span className="font-display font-bold">Gün {day.dayNumber} toplamı</span>
                    {plan.targetCalories ? (
                      <span className="ml-3 text-xs text-forest-foreground/70">
                        hedef {plan.targetCalories} kcal ·{" "}
                        <span className="text-lime">
                          <TargetDelta calories={day.totals.calories} target={plan.targetCalories} />
                        </span>
                      </span>
                    ) : null}
                  </td>
                  <td className="px-2 py-2.5 text-right font-bold tabular">{formatAmount(day.totals.calories)}</td>
                  <td className="px-2 py-2.5 text-right tabular">{formatAmount(day.totals.protein)}</td>
                  <td className="px-2 py-2.5 text-right tabular">{formatAmount(day.totals.carbs)}</td>
                  <td className="px-2 py-2.5 text-right tabular">{formatAmount(day.totals.fat)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Öğün ekle</span>
              {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  data-testid={`add-meal-${type}`}
                  disabled={addMeal.isLoading}
                  onClick={() => addMeal.mutate({ dietPlanDayId: day.id, mealType: type })}
                  className={`flex items-center gap-1 rounded-full border px-3 py-1 text-sm font-medium transition hover:border-primary hover:bg-accent ${
                    usedTypes.has(type) ? "text-muted-foreground" : "text-foreground"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" /> {MEAL_TYPE_LABELS[type]}
                </button>
              ))}
            </div>
            <MacroShare {...day.totals} />
          </div>
        </>
      )}
    </div>
  );
}

function MealBlock({
  meal,
  isDraft,
  onChanged,
}: {
  meal: DietPlanDetail["days"][number]["meals"][number];
  isDraft: boolean;
  onChanged: () => void;
}) {
  return (
    <>
      <SheetMealHeader meal={meal} canDelete={isDraft} onChanged={onChanged} />
      {meal.items.map((item) => (
        <SheetItemRow key={item.id} item={item} canDelete={isDraft} onChanged={onChanged} />
      ))}
      {/* Gönderilmiş planda da besin eklenebilir; silme yalnızca taslakta */}
      <SheetAddRow mealId={meal.id} onAdded={onChanged} />
    </>
  );
}
