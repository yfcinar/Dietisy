"use client";

import Link from "next/link";
import {
  Calculator,
  CalendarDays,
  ClipboardList,
  Flame,
  LineChart,
  MessageCircle,
  NotebookPen,
  Scale,
  Search,
  Stethoscope,
  TrendingUp,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";
import { QuickActionGrid } from "@/components/dashboard/QuickActionGrid";
import { StatTile } from "@/components/dashboard/StatTile";
import { WelcomeBanner } from "@/components/dashboard/WelcomeBanner";
import { EmptyState } from "@/components/EmptyState";
import { resolveAvatarUrl } from "@/components/profile/AvatarUploader";
import { WeightChart } from "@/components/WeightChart";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function formatShortDateTime(iso: string): string {
  return new Date(iso).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

export default function DanisanPanelPage() {
  const user = useAuthStore((state) => state.user);
  const plansQuery = trpc.dietPlans.list.useQuery({});
  const appointmentsQuery = trpc.appointments.listForClient.useQuery();
  const progressQuery = trpc.progress.list.useQuery({});
  const dietitiansQuery = trpc.clients.getMyDietitians.useQuery();
  const estimateQuery = trpc.clients.personalEstimate.useQuery();

  // Liste aktif ve tamamlanmış planları içerir; panelde her zaman aktif olan gösterilir.
  const activePlan = plansQuery.data?.find((plan) => plan.status === "ACTIVE") ?? plansQuery.data?.[0];
  const now = Date.now();
  const upcomingAppointment = (appointmentsQuery.data ?? [])
    .filter((a) => a.status === "SCHEDULED" && new Date(a.scheduledAt).getTime() >= now)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0];
  const weightLogs = (progressQuery.data ?? []).filter((log) => log.weightKg !== null);
  const latestWeight = weightLogs[weightLogs.length - 1];
  const previousWeight = weightLogs[weightLogs.length - 2];
  const weightDelta =
    latestWeight && previousWeight && latestWeight.weightKg !== null && previousWeight.weightKg !== null
      ? Math.round((latestWeight.weightKg - previousWeight.weightKg) * 10) / 10
      : null;
  const dietitians = dietitiansQuery.data ?? [];
  const hasNoDietitian = dietitiansQuery.data !== undefined && dietitians.length === 0;
  const estimate = estimateQuery.data;

  const bannerMessage = activePlan
    ? `Aktif planın “${activePlan.title}”.${upcomingAppointment ? ` Sıradaki randevun ${formatShortDateTime(upcomingAppointment.scheduledAt)}.` : ""} Bugünü işaretlemeyi unutma.`
    : "Diyetisyenin bir plan gönderdiğinde burada görünecek. Bu arada günlüğünü tutmaya başlayabilirsin.";

  return (
    <div className="space-y-8">
      <WelcomeBanner
        name={user?.firstName ?? "Hoş geldin"}
        message={bannerMessage}
        actions={
          <>
            <Button asChild variant="secondary" size="lg" className="shadow-lg">
              <Link href="/danisan/gunluk">
                <NotebookPen className="mr-2 h-4 w-4" />
                Bugünü işaretle
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link href="/danisan/plan">Diyetlerim</Link>
            </Button>
          </>
        }
      />

      {hasNoDietitian && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-primary/20 bg-accent p-5">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Stethoscope className="h-6 w-6" />
            </span>
            <div>
              <p className="font-semibold text-foreground">Henüz bir diyetisyene bağlı değilsiniz</p>
              <p className="text-sm text-muted-foreground">
                Diyet planı, randevu ve mesajlaşma, bir diyetisyenle bağlantı kurduğunuzda (bir paket satın aldığınızda)
                aktif olur.
              </p>
            </div>
          </div>
          <Button asChild>
            <Link href="/diyetisyenler">
              <Search className="mr-2 h-4 w-4" />
              Diyetisyen keşfet
            </Link>
          </Button>
        </Card>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={ClipboardList}
          label="Aktif diyet planı"
          isLoading={plansQuery.isLoading}
          value={activePlan ? (activePlan.targetCalories ? `${activePlan.targetCalories} kcal` : "Aktif") : "Yok"}
          hint={activePlan ? activePlan.title : "Henüz gönderilmiş plan yok"}
          href="/danisan/plan"
        />
        <StatTile
          icon={CalendarDays}
          label="Yaklaşan randevu"
          isLoading={appointmentsQuery.isLoading}
          value={upcomingAppointment ? formatShortDateTime(upcomingAppointment.scheduledAt) : "Yok"}
          hint={
            upcomingAppointment
              ? `${upcomingAppointment.counterpartFirstName} ${upcomingAppointment.counterpartLastName}`
              : "Planlanmış randevu bulunmuyor"
          }
          href="/danisan/randevular"
        />
        <StatTile
          icon={Scale}
          label="Son kilo"
          isLoading={progressQuery.isLoading}
          value={latestWeight?.weightKg != null ? `${latestWeight.weightKg} kg` : "—"}
          hint={
            latestWeight
              ? `${formatShortDate(latestWeight.logDate)}${weightDelta !== null && weightDelta !== 0 ? ` · ${weightDelta > 0 ? "+" : ""}${String(weightDelta).replace(".", ",")} kg` : ""}`
              : "Henüz ölçüm kaydın yok"
          }
          tone={weightDelta !== null && weightDelta < 0 ? "success" : "default"}
          href="/danisan/ilerleme"
        />
        <StatTile
          icon={Flame}
          label="Sana özel kalori hedefi"
          isLoading={estimateQuery.isLoading}
          value={estimate?.ready && estimate.energy ? `${estimate.energy.targetCalories} kcal` : "Hesapla"}
          hint={estimate?.ready ? "Tahmini günlük hedef" : "Bilgilerini tamamla, hedefini seç"}
          href="/referans-degerleri"
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-5">
        <Card className="min-w-0 space-y-3 p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <TrendingUp className="h-5 w-5 text-primary" />
              Kilo geçmişin
            </h2>
            <Link href="/danisan/ilerleme" className="text-sm font-medium text-primary hover:underline">
              Ölçüm ekle →
            </Link>
          </div>
          {progressQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Yükleniyor...</p>
          ) : (
            <WeightChart logs={progressQuery.data ?? []} />
          )}
        </Card>

        <Card className="min-w-0 space-y-3 p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Stethoscope className="h-5 w-5 text-primary" />
            Diyetisyenin
          </h2>
          {dietitians.length === 0 ? (
            <EmptyState
              icon={Stethoscope}
              title="Henüz bağlı değilsin"
              description="Bir paket satın aldığında diyetisyenin burada görünür."
            />
          ) : (
            <ul className="space-y-3">
              {dietitians.map((dietitian) => (
                <li key={dietitian.id} className="flex items-center gap-3 rounded-xl border p-3">
                  <Avatar className="h-11 w-11">
                    {dietitian.avatarUrl && <AvatarImage src={resolveAvatarUrl(dietitian.avatarUrl) ?? undefined} alt="" />}
                    <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                      {dietitian.firstName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">
                      {dietitian.firstName} {dietitian.lastName}
                    </p>
                    {dietitian.title && <p className="truncate text-xs text-muted-foreground">{dietitian.title}</p>}
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/danisan/mesajlar">
                      <MessageCircle className="mr-1.5 h-4 w-4" />
                      Mesaj
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <QuickActionGrid
        actions={[
          { href: "/danisan/gunluk", icon: NotebookPen, title: "Günlüğüm", description: "Öğünlerini ve suyunu işaretle" },
          { href: "/danisan/plan", icon: ClipboardList, title: "Diyetlerim", description: "Diyetisyeninin gönderdiği planlar" },
          { href: "/referans-degerleri", icon: Calculator, title: "Hedeflerim", description: "Kalori, makro ve su tahminin" },
          { href: "/danisan/ilerleme", icon: LineChart, title: "İlerleme", description: "Kilo ve ölçüm geçmişin" },
          { href: "/danisan/randevular", icon: CalendarDays, title: "Randevularım", description: "Randevu al ve yönet" },
          { href: "/danisan/mesajlar", icon: MessageCircle, title: "Mesajlar", description: "Diyetisyeninle yaz" },
        ]}
      />
    </div>
  );
}
