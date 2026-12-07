"use client";

import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";

// Besin arama veritabanı seçimi: "mine" = diyetisyenin profildeki tercihleri, "all" = tüm veritabanları,
// diğerleri tek bir veritabanının id'sidir. Tercih yoksa varsayılan "all"dur.
export type FoodSourceChoice = string;

export function useFoodSourceFilter() {
  const role = useAuthStore((state) => state.user?.role);
  const sourcesQuery = trpc.foods.sources.useQuery(undefined, { staleTime: 5 * 60_000 });
  const profileQuery = trpc.dietitians.getProfile.useQuery(undefined, { enabled: role === "DIETITIAN", staleTime: 60_000 });

  const preferred = profileQuery.data?.preferredFoodSourceIds ?? [];
  const hasPreferences = preferred.length > 0;
  const [choice, setChoice] = useState<FoodSourceChoice | null>(null);

  // Tercihler yüklenince varsayılan seçimi bir kez belirle (kullanıcı değiştirdiyse dokunma).
  useEffect(() => {
    if (choice === null && (role !== "DIETITIAN" || profileQuery.isSuccess)) {
      setChoice(hasPreferences ? "mine" : "all");
    }
  }, [choice, role, profileQuery.isSuccess, hasPreferences]);

  const effective = choice ?? "all";
  const sourceIds = effective === "all" ? undefined : effective === "mine" ? preferred : [effective];

  return {
    sources: sourcesQuery.data ?? [],
    hasPreferences,
    choice: effective,
    setChoice,
    sourceIds,
    // Tek veritabanı varsa seçici gösterilmez.
    visible: (sourcesQuery.data?.length ?? 0) > 1,
  };
}

export function FoodSourceSelect({
  filter,
  className,
}: {
  filter: ReturnType<typeof useFoodSourceFilter>;
  className?: string;
}) {
  if (!filter.visible) return null;
  return (
    <select
      value={filter.choice}
      onChange={(event) => filter.setChoice(event.target.value)}
      aria-label="Besin veritabanı"
      title="Hangi besin veritabanında aranacağını seçin"
      className={className ?? "h-7 max-w-[11rem] shrink-0 rounded-full border bg-background px-2 text-xs font-semibold text-muted-foreground"}
    >
      {filter.hasPreferences && <option value="mine">Tercihlerim</option>}
      <option value="all">Tüm veritabanları</option>
      {filter.sources.map((source) => (
        <option key={source.id} value={source.id}>
          {source.name}
        </option>
      ))}
    </select>
  );
}
