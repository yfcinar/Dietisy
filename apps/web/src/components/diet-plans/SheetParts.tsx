"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import type { DietPlanMealItemView, DietPlanMealView, MeasurementUnit } from "@dietisy/shared";
import { UNIT_LABELS } from "@/components/tracking/tracking-ui";
import { MEAL_TYPE_LABELS, formatAmount } from "./diet-plan-ui";
import { FoodSourceSelect, useFoodSourceFilter } from "@/components/foods/FoodSourceFilter";

// Excel benzeri tablo hücre stilleri: ince çizgiler, sağa yaslı tabular sayılar, odakta yeşil çerçeve.
const NUM_CELL = "px-2 py-1.5 text-right tabular text-foreground/80 whitespace-nowrap";
const CELL_INPUT =
  "h-8 rounded-md border border-transparent bg-transparent px-2 text-sm text-foreground outline-none transition hover:border-border focus:border-primary focus:bg-background focus:ring-2 focus:ring-primary/20";

// Enter: bir sonraki miktar hücresine geç (tablo hücreleri arasında klavye ile dolaşma).
function focusNextQty(current: HTMLInputElement) {
  const all = Array.from(document.querySelectorAll<HTMLInputElement>("[data-sheet-qty]"));
  const next = all[all.indexOf(current) + 1];
  if (next) {
    next.focus();
    next.select();
  } else {
    current.blur();
  }
}

export function MacroCells({ totals, bold }: { totals: { calories: number; protein: number; carbs: number; fat: number }; bold?: boolean }) {
  const cls = `${NUM_CELL} ${bold ? "font-semibold text-foreground" : ""}`;
  return (
    <>
      <td className={cls}>{formatAmount(totals.calories)}</td>
      <td className={cls}>{formatAmount(totals.protein)}</td>
      <td className={cls}>{formatAmount(totals.carbs)}</td>
      <td className={cls}>{formatAmount(totals.fat)}</td>
    </>
  );
}

// ── Öğün başlık satırı: ad, saat ve not hücreleri doğrudan düzenlenir (odak kaybında kaydedilir) ──
export function SheetMealHeader({
  meal,
  canDelete,
  onChanged,
}: {
  meal: DietPlanMealView;
  canDelete: boolean;
  onChanged: () => void;
}) {
  const [time, setTime] = useState(meal.plannedTime ?? "");
  const [note, setNote] = useState(meal.note ?? "");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setTime(meal.plannedTime ?? ""), [meal.plannedTime]);
  useEffect(() => setNote(meal.note ?? ""), [meal.note]);

  const updateMeal = trpc.dietPlans.updateMeal.useMutation({
    onSuccess: () => {
      setError(null);
      onChanged();
    },
    onError: (err) => setError(err.message),
  });
  const removeMeal = trpc.dietPlans.removeMeal.useMutation({ onSuccess: onChanged, onError: (err) => setError(err.message) });

  function save(nextTime: string, nextNote: string) {
    if (nextTime === (meal.plannedTime ?? "") && nextNote.trim() === (meal.note ?? "")) return;
    updateMeal.mutate({ dietPlanMealId: meal.id, plannedTime: nextTime || null, note: nextNote.trim() || null });
  }

  return (
    <tr className="border-y border-forest/10 bg-sage/60">
      <td colSpan={3} className="px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-sm font-bold text-forest">{MEAL_TYPE_LABELS[meal.mealType]}</span>
          <input
            type="time"
            value={time}
            aria-label="Öğün saati"
            onChange={(event) => setTime(event.target.value)}
            onBlur={() => save(time, note)}
            className={`${CELL_INPUT} w-[6.5rem] bg-white/60`}
          />
          <input
            type="text"
            value={note}
            maxLength={500}
            placeholder="Danışana not (opsiyonel)"
            aria-label="Öğün notu"
            onChange={(event) => setNote(event.target.value)}
            onBlur={() => save(time, note)}
            onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
            className={`${CELL_INPUT} min-w-[10rem] flex-1 bg-white/60 italic`}
          />
        </div>
        {error && <p className="px-2 text-xs text-destructive">{error}</p>}
      </td>
      <MacroCells totals={meal.totals} bold />
      <td className="w-10 px-1 text-center">
        {canDelete && (
          <button
            type="button"
            title="Öğünü sil"
            aria-label="Öğünü sil"
            disabled={removeMeal.isLoading}
            className="rounded-md p-1.5 text-forest/60 transition hover:bg-destructive/10 hover:text-destructive"
            onClick={() => {
              if (window.confirm("Bu öğün ve içindeki tüm besinler silinsin mi?")) {
                removeMeal.mutate({ dietPlanMealId: meal.id });
              }
            }}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </td>
    </tr>
  );
}

// ── Besin satırı: miktar ve birim hücreleri doğrudan düzenlenir ──
export function SheetItemRow({
  item,
  canDelete,
  onChanged,
}: {
  item: DietPlanMealItemView;
  canDelete: boolean;
  onChanged: () => void;
}) {
  const [qty, setQty] = useState(String(item.quantity));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setQty(String(item.quantity)), [item.quantity]);

  const update = trpc.dietPlans.updateMealItem.useMutation({
    onSuccess: () => {
      setError(null);
      onChanged();
    },
    onError: (err) => {
      setError(err.message);
      setQty(String(item.quantity));
    },
  });
  const remove = trpc.dietPlans.removeMealItem.useMutation({ onSuccess: onChanged, onError: (err) => setError(err.message) });
  const isRecipe = item.recipeId !== null;

  function commit(unit: MeasurementUnit = item.unit) {
    const value = Number(qty.replace(",", "."));
    if (!(value > 0)) {
      setQty(String(item.quantity));
      return;
    }
    if (value === item.quantity && unit === item.unit) return;
    update.mutate({ dietPlanMealItemId: item.id, quantity: value, unit });
  }

  return (
    <tr className="group border-b border-border/70 transition-colors hover:bg-accent/40">
      <td className="py-1 pl-6 pr-2 text-sm text-foreground">
        {item.itemName}
        {isRecipe && <span className="ml-1.5 rounded-full bg-lime/50 px-1.5 py-0.5 text-[10px] font-semibold text-forest">tarif</span>}
        {error && <span className="block text-xs text-destructive">{error}</span>}
      </td>
      <td className="w-24 px-1 py-0.5">
        <input
          type="number"
          min="0"
          step="0.1"
          inputMode="decimal"
          data-sheet-qty
          aria-label={`${item.itemName} miktarı`}
          value={qty}
          onChange={(event) => setQty(event.target.value)}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => commit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              focusNextQty(event.currentTarget);
            }
            if (event.key === "Escape") {
              setQty(String(item.quantity));
              event.currentTarget.blur();
            }
          }}
          className={`${CELL_INPUT} w-full text-right tabular`}
        />
      </td>
      <td className="w-24 px-1 py-0.5">
        {isRecipe ? (
          <span className="px-2 text-sm text-muted-foreground">porsiyon</span>
        ) : (
          <select
            value={item.unit}
            aria-label={`${item.itemName} birimi`}
            onChange={(event) => commit(event.target.value as MeasurementUnit)}
            className={`${CELL_INPUT} w-full cursor-pointer`}
          >
            {Object.entries(UNIT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
      </td>
      <MacroCells totals={item} />
      <td className="w-10 px-1 text-center">
        {canDelete && (
          <button
            type="button"
            title="Besini sil"
            aria-label={`${item.itemName} sil`}
            disabled={remove.isLoading}
            className="rounded-md p-1.5 text-muted-foreground/60 opacity-0 transition hover:bg-destructive/10 hover:text-destructive focus:opacity-100 group-hover:opacity-100"
            onClick={() => remove.mutate({ dietPlanMealItemId: item.id })}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </td>
    </tr>
  );
}

// ── Ekleme satırı: yaz, Enter ile ilk sonucu ekle (varsayılan 100 g), sonra miktarı hücreden düzelt ──
export function SheetAddRow({ mealId, onAdded }: { mealId: string; onAdded: () => void }) {
  const utils = trpc.useUtils();
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"FOOD" | "RECIPE">("FOOD");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sourceFilter = useFoodSourceFilter();
  const foodSearch = trpc.foods.search.useQuery(
    { query, limit: 8, sourceIds: sourceFilter.sourceIds },
    { enabled: mode === "FOOD" && query.trim().length > 1 },
  );
  const recipes = trpc.recipes.list.useQuery({ mineOnly: false }, { enabled: mode === "RECIPE" && focused });
  const frequent = trpc.dietPlans.frequentFoods.useQuery(undefined, { enabled: mode === "FOOD" && focused, staleTime: 60_000 });

  const add = trpc.dietPlans.addMealItem.useMutation({
    onSuccess: () => {
      setQuery("");
      setError(null);
      utils.dietPlans.frequentFoods.invalidate();
      onAdded();
      inputRef.current?.focus();
    },
    onError: (err) => setError(err.message),
  });

  function pick(id: string) {
    setError(null);
    add.mutate({
      dietPlanMealId: mealId,
      ...(mode === "FOOD" ? { foodItemId: id } : { recipeId: id }),
      quantity: mode === "FOOD" ? 100 : 1,
      unit: mode === "FOOD" ? "GRAM" : "PORTION",
    });
  }

  const needle = query.trim().toLowerCase();
  const recipeResults = (recipes.data ?? []).filter((r) => !needle || r.name.toLowerCase().includes(needle)).slice(0, 8);
  const foodResults = foodSearch.data?.items ?? [];
  const showFrequent = mode === "FOOD" && focused && query.trim().length <= 1 && (frequent.data?.length ?? 0) > 0;
  const showResults = focused && (mode === "FOOD" ? foodResults.length > 0 : recipeResults.length > 0);

  return (
    <tr className="border-b border-border/70">
      <td colSpan={8} className="px-2 py-1 pl-6">
        <div className="flex items-center gap-2">
          <span className="text-lg leading-none text-primary">+</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            data-testid="sheet-add-input"
            placeholder={mode === "FOOD" ? "Besin ekle: yazın, Enter ile ilk sonucu ekleyin" : "Tarif ekle: tarif adını yazın"}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setFocused(true)}
            // tıklamayı yakalamak için kapanışı geciktir
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                const first = mode === "FOOD" ? foodResults[0] : recipeResults[0];
                if (first) pick(first.id);
              }
              if (event.key === "Escape") event.currentTarget.blur();
            }}
            className={`${CELL_INPUT} min-w-0 flex-1 placeholder:text-muted-foreground/70`}
          />
          {mode === "FOOD" && <FoodSourceSelect filter={sourceFilter} />}
          <div className="flex shrink-0 overflow-hidden rounded-full border text-xs font-semibold">
            {(["FOOD", "RECIPE"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setMode(value);
                  setQuery("");
                  inputRef.current?.focus();
                }}
                className={`px-3 py-1 ${mode === value ? "bg-forest text-forest-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
              >
                {value === "FOOD" ? "Besin" : "Tarif"}
              </button>
            ))}
          </div>
        </div>

        {showFrequent && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-6">
            <span className="text-xs text-muted-foreground">Sık kullanılan:</span>
            {frequent.data?.map((food) => (
              <button
                key={food.id}
                type="button"
                data-testid="frequent-food"
                title={`${food.calories} kcal/100g · ${food.usageCount} kez kullanıldı`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(food.id)}
                className="rounded-full border bg-background px-2.5 py-0.5 text-xs hover:border-primary hover:bg-accent"
              >
                {food.name}
              </button>
            ))}
          </div>
        )}

        {showResults && (
          <ul className="mt-1.5 max-h-52 divide-y overflow-y-auto rounded-xl border bg-card text-sm shadow-sm">
            {mode === "FOOD"
              ? foodResults.map((food) => (
                  <li key={food.id}>
                    <button
                      type="button"
                      data-testid="food-search-result"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(food.id)}
                      className="flex w-full justify-between gap-3 px-3 py-1.5 text-left hover:bg-accent"
                    >
                      <span>
                        {food.name}
                        {sourceFilter.visible && food.sourceName && (
                          <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {food.sourceName}
                          </span>
                        )}
                      </span>
                      <span className="tabular text-muted-foreground">{food.calories} kcal/100g</span>
                    </button>
                  </li>
                ))
              : recipeResults.map((recipe) => (
                  <li key={recipe.id}>
                    <button
                      type="button"
                      data-testid="recipe-search-result"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(recipe.id)}
                      className="flex w-full justify-between gap-3 px-3 py-1.5 text-left hover:bg-accent"
                    >
                      <span>{recipe.name}</span>
                      <span className="tabular text-muted-foreground">{recipe.totalsPerServing.calories} kcal/porsiyon</span>
                    </button>
                  </li>
                ))}
          </ul>
        )}
        {focused && mode === "FOOD" && query.trim().length > 1 && foodSearch.data && foodResults.length === 0 && (
          <p className="mt-1 pl-6 text-xs text-muted-foreground">Sonuç bulunamadı.</p>
        )}
        {add.isLoading && <p className="mt-1 pl-6 text-xs text-muted-foreground">Ekleniyor...</p>}
        {error && <p className="mt-1 pl-6 text-xs text-destructive">{error}</p>}
      </td>
    </tr>
  );
}
