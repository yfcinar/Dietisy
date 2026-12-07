"use client";

import Link from "next/link";
import { Printer } from "lucide-react";
import { MEAL_TYPE_LABELS } from "@dietisy/shared";
import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { UNIT_LABELS } from "@/components/tracking/tracking-ui";
import { formatAmount } from "./diet-plan-ui";
import { NutrientTable } from "./NutrientAnalysis";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });

// Diyet planının yazdırılabilir / PDF'e kaydedilebilir çıktısı. Tarayıcının "Yazdır → PDF olarak kaydet"i kullanılır;
// menü ve alt bilgi yazdırmada gizlenir. Diyetisyen ve danışan (kendi planı için) aynı sayfayı kullanır.
export function PlanPrintView({ planId }: { planId: string }) {
  const user = useAuthStore((state) => state.user);
  const planQuery = trpc.dietPlans.getById.useQuery({ id: planId });
  const clientsQuery = trpc.dietitians.getMyClients.useQuery(undefined, { enabled: user?.role === "DIETITIAN" });
  const analysisQuery = trpc.dietPlans.analysis.useQuery({ dietPlanId: planId });

  if (planQuery.isLoading) return <p className="text-muted-foreground">Plan yükleniyor...</p>;
  if (planQuery.isError || !planQuery.data) return <p className="text-destructive">Plan bulunamadı ya da erişim yetkin yok.</p>;

  const plan = planQuery.data;
  const client = clientsQuery.data?.find((c) => c.id === plan.clientId);
  const mealTime = (time: string | null) => (time ? time.slice(0, 5) : "");
  const backHref = user?.role === "DIETITIAN" ? `/diyetisyen/diyetler/${plan.id}` : "/danisan/plan";

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={backHref} className="text-sm font-medium text-primary hover:underline">
          ← Plana dön
        </Link>
        <Button className="rounded-full" onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" /> Yazdır / PDF olarak kaydet
        </Button>
      </div>

      <article className="rounded-3xl border bg-white p-8 text-[13px] leading-relaxed text-neutral-900 print:rounded-none print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-4 border-b-2 border-[#0f2a1d] pb-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0f2a1d]">{plan.title}</h1>
            <p className="mt-1 text-neutral-600">
              {fmtDate(plan.startDate)}
              {plan.endDate ? ` – ${fmtDate(plan.endDate)}` : ""}
              {plan.targetCalories ? ` · Günlük hedef: ${plan.targetCalories} kcal` : ""}
            </p>
            {client && (
              <p className="text-neutral-600">
                Danışan: <b>{client.firstName} {client.lastName}</b>
              </p>
            )}
            {user?.role === "DIETITIAN" && (
              <p className="text-neutral-600">
                Hazırlayan: <b>Dyt. {user.firstName} {user.lastName}</b>
              </p>
            )}
          </div>
          <Logo className="text-3xl" />
        </header>

        {plan.days.length === 0 && <p className="py-6 text-neutral-600">Bu planda henüz gün yok.</p>}

        {plan.days.map((day, dayIndex) => (
          <section key={day.id} className={dayIndex > 0 ? "mt-6 break-before-page print:mt-0" : "mt-5"}>
            <h2 className="mb-2 rounded bg-[#0f2a1d] px-3 py-1.5 text-sm font-bold text-white">Gün {day.dayNumber}</h2>
            {day.meals.length === 0 && <p className="text-neutral-500">Bu günde öğün yok.</p>}
            {day.meals.map((meal) => (
              <div key={meal.id} className="mb-3 break-inside-avoid">
                <div className="flex items-baseline justify-between border-b border-neutral-300 pb-0.5">
                  <h3 className="font-bold text-[#0f2a1d]">
                    {MEAL_TYPE_LABELS[meal.mealType]}
                    {mealTime(meal.plannedTime) && <span className="ml-2 font-normal text-neutral-500">{mealTime(meal.plannedTime)}</span>}
                  </h3>
                  <span className="tabular text-xs text-neutral-500">{formatAmount(meal.totals.calories)} kcal</span>
                </div>
                {meal.note && <p className="mt-0.5 italic text-neutral-600">Not: {meal.note}</p>}
                <table className="mt-1 w-full">
                  <tbody>
                    {meal.items.map((item) => (
                      <tr key={item.id} className="border-b border-neutral-100">
                        <td className="py-0.5 pr-2">{item.itemName}</td>
                        <td className="tabular whitespace-nowrap py-0.5 pr-3 text-right">
                          {formatAmount(item.quantity)} {UNIT_LABELS[item.unit]}
                        </td>
                        <td className="tabular w-16 py-0.5 text-right text-neutral-600">{formatAmount(item.calories)} kcal</td>
                      </tr>
                    ))}
                    {meal.items.length === 0 && (
                      <tr>
                        <td className="py-0.5 text-neutral-400" colSpan={3}>
                          Besin eklenmemiş
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ))}
            <div className="mt-2 flex flex-wrap justify-between gap-2 rounded bg-[#eaf3e2] px-3 py-1.5 font-semibold text-[#0f2a1d]">
              <span>Gün {day.dayNumber} toplamı</span>
              <span className="tabular">
                {formatAmount(day.totals.calories)} kcal · Protein {formatAmount(day.totals.protein)} g · Karbonhidrat{" "}
                {formatAmount(day.totals.carbs)} g · Yağ {formatAmount(day.totals.fat)} g
              </span>
            </div>
          </section>
        ))}

        {analysisQuery.data && analysisQuery.data.days.some((d) => d.itemCount > 0) && (
          <section className="mt-6 break-inside-avoid">
            <h2 className="mb-2 rounded bg-[#0f2a1d] px-3 py-1.5 text-sm font-bold text-white">
              Mikro besin özeti (günlük ortalama)
            </h2>
            <NutrientTable rows={analysisQuery.data.average} compact />
            <p className="mt-1 text-[11px] text-neutral-500">
              Referans: {analysisQuery.data.reference.ageYears} yaş {analysisQuery.data.reference.gender === "MALE" ? "erkek" : "kadın"} · IOM/NASEM DRI,
              sodyum için DSÖ üst sınırı. Genel değerlerdir, kişisel ihtiyaçlar için diyetisyenine danış.
            </p>
          </section>
        )}

        <footer className="mt-6 border-t pt-3 text-[11px] text-neutral-500">
          Bu plan Dietisy ile hazırlanmıştır (dietisy.com). Kişiye özel bir beslenme planıdır; diyetisyeninin önerilerine uyman ve
          rahatsızlık hâlinde ona danışman gerekir.
        </footer>
      </article>
    </div>
  );
}
