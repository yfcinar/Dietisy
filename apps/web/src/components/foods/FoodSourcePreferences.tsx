"use client";

import { useEffect, useState } from "react";
import { Database } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Diyetisyenin profilinde: diyet yazarken ve tarif hazırlarken hangi besin veritabanlarının
// kullanılacağını seçtiği kart. Hiçbiri seçilmezse tüm veritabanlarında aranır.
export function FoodSourcePreferences() {
  const utils = trpc.useUtils();
  const sources = trpc.foods.sources.useQuery(undefined, { staleTime: 5 * 60_000 });
  const profile = trpc.dietitians.getProfile.useQuery();
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (profile.data) setSelected(profile.data.preferredFoodSourceIds);
  }, [profile.data]);

  const save = trpc.dietitians.setFoodSourcePreferences.useMutation({
    onSuccess: () => utils.dietitians.getProfile.invalidate(),
  });

  const saved = profile.data?.preferredFoodSourceIds ?? [];
  const dirty = selected.length !== saved.length || selected.some((id) => !saved.includes(id));

  if (!sources.data || sources.data.length === 0) return null;

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  return (
    <Card className="space-y-4 rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage text-primary">
          <Database className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-base font-bold text-foreground">Besin veritabanlarım</h2>
          <p className="text-sm text-muted-foreground">
            Diyet yazarken ve tarif hazırlarken besinler yalnızca seçtiğin veritabanlarında aranır. Hiçbirini seçmezsen tümünde aranır.
            Arama sırasında bunu istediğin an değiştirebilirsin.
          </p>
        </div>
      </div>

      <ul className="divide-y rounded-xl border">
        {sources.data.map((source) => (
          <li key={source.id}>
            <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-muted/40">
              <input
                type="checkbox"
                className="mt-1"
                checked={selected.includes(source.id)}
                onChange={() => toggle(source.id)}
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">
                  {source.name} <span className="font-normal text-muted-foreground">· {source.foodCount.toLocaleString("tr-TR")} besin</span>
                </span>
                <span className="block text-xs text-muted-foreground">{source.citation}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-3">
        <Button className="rounded-full" disabled={!dirty || save.isLoading} onClick={() => save.mutate({ sourceIds: selected })}>
          {save.isLoading ? "Kaydediliyor..." : "Kaydet"}
        </Button>
        {save.isSuccess && !dirty && <span className="text-sm text-primary">Kaydedildi.</span>}
        {save.error && <span className="text-sm text-destructive">{save.error.message}</span>}
      </div>
    </Card>
  );
}
