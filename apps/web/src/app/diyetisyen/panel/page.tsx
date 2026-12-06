"use client";

import Link from "next/link";
import {
  CalendarClock,
  CalendarDays,
  ChefHat,
  FilePenLine,
  MessageCircle,
  Package,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";
import { QuickActionGrid } from "@/components/dashboard/QuickActionGrid";
import { StatTile } from "@/components/dashboard/StatTile";
import { WelcomeBanner } from "@/components/dashboard/WelcomeBanner";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function formatShortDateTime(iso: string): string {
  return new Date(iso).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function DiyetisyenPanelPage() {
  const user = useAuthStore((state) => state.user);
  const clientsQuery = trpc.dietitians.getMyClients.useQuery();
  const appointmentsQuery = trpc.appointments.listForDietitian.useQuery();
  const ordersQuery = trpc.orders.listForDietitian.useQuery();

  const clients = clientsQuery.data ?? [];
  const pendingAppointments = (appointmentsQuery.data ?? [])
    .filter((a) => a.status === "SCHEDULED")
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const orders = ordersQuery.data ?? [];
  const paidOrders = orders.filter((order) => order.status === "PAID");
  const totalEarnings = paidOrders.reduce((sum, order) => sum + order.dietitianPayoutAmount, 0);

  const bannerMessage = clientsQuery.isLoading
    ? "Panelin hazırlanıyor..."
    : `${clients.length} danışanın ve ${pendingAppointments.length} bekleyen randevun var.`;

  return (
    <div className="space-y-8">
      <WelcomeBanner
        name={user ? `${user.firstName} ${user.lastName}` : "Hoş geldiniz"}
        message={bannerMessage}
        actions={
          <>
            <Button asChild variant="secondary" size="lg" className="shadow-lg">
              <Link href="/diyetisyen/danisanlar">
                <Users className="mr-2 h-4 w-4" />
                Danışanlarım
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link href="/diyetisyen/randevular">Randevular</Link>
            </Button>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={Users}
          label="Danışan sayısı"
          isLoading={clientsQuery.isLoading}
          value={clients.length}
          hint="Bağlı danışanların"
          href="/diyetisyen/danisanlar"
        />
        <StatTile
          icon={CalendarClock}
          label="Bekleyen randevu"
          isLoading={appointmentsQuery.isLoading}
          value={pendingAppointments.length}
          hint={pendingAppointments[0] ? `Sıradaki: ${formatShortDateTime(pendingAppointments[0].scheduledAt)}` : "Planlanmış randevu yok"}
          href="/diyetisyen/randevular"
        />
        <StatTile
          icon={Wallet}
          label="Toplam kazanç"
          isLoading={ordersQuery.isLoading}
          value={`${totalEarnings.toFixed(2)} TRY`}
          hint="Ödenmiş siparişlerden"
          tone="success"
          href="/diyetisyen/siparisler"
        />
        <StatTile
          icon={Receipt}
          label="Satılan paket"
          isLoading={ordersQuery.isLoading}
          value={paidOrders.length}
          hint="Ödenmiş sipariş sayısı"
          href="/diyetisyen/siparisler"
        />
      </section>

      <Card className="space-y-4 border-primary/20 bg-accent/60 p-5">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <FilePenLine className="h-6 w-6" />
          </span>
          <div>
            <p className="font-semibold text-foreground">Diyet yazmak için</p>
            <p className="text-sm text-muted-foreground">
              Danışanın olmasa da diyet yazabilirsin: tabloda doldur, kütüphanene kaydet, hazır olunca danışana ata ve{" "}
              <span className="font-medium text-foreground">Danışana Gönder</span> ile yayınla.
            </p>
          </div>
          <Button asChild className="ml-auto shrink-0 rounded-full">
            <Link href="/diyetisyen/diyetler">Diyet yaz</Link>
          </Button>
        </div>
        {clientsQuery.data && clients.length === 0 && (
          <p className="text-sm text-muted-foreground">Henüz danışanın yok; yine de serbest bir diyet yazıp kütüphanene ekleyebilirsin.</p>
        )}
        {clients.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {clients.slice(0, 6).map((client) => (
              <li key={client.id}>
                <Link
                  href={`/diyetisyen/danisanlar/${client.id}/plan-olustur`}
                  className="inline-block rounded-lg border bg-background px-3 py-1.5 text-sm font-medium text-primary shadow-sm transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  {client.firstName} {client.lastName} için diyet yaz →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
              <Receipt className="h-5 w-5 text-primary" />
              Son siparişler
            </h2>
            <Link href="/diyetisyen/siparisler" className="text-sm font-medium text-primary hover:underline">
              Tümü →
            </Link>
          </div>
          {orders.length === 0 ? (
            <EmptyState icon={Receipt} title="Henüz sipariş yok" description="Paketlerin satın alındığında burada görünür." />
          ) : (
            <ul className="divide-y">
              {orders.slice(0, 5).map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-foreground">{order.packageTitle}</span>
                    <span className="text-muted-foreground">
                      {order.counterpartFirstName} {order.counterpartLastName}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-foreground">
                    {order.dietitianPayoutAmount} {order.currency}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
              <CalendarDays className="h-5 w-5 text-primary" />
              Yaklaşan randevular
            </h2>
            <Link href="/diyetisyen/randevular" className="text-sm font-medium text-primary hover:underline">
              Takvim →
            </Link>
          </div>
          {pendingAppointments.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Yaklaşan randevu yok" description="Yeni randevular burada listelenir." />
          ) : (
            <ul className="divide-y">
              {pendingAppointments.slice(0, 5).map((appointment) => (
                <li key={appointment.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="font-medium text-foreground">
                    {appointment.counterpartFirstName} {appointment.counterpartLastName}
                  </span>
                  <span className="text-muted-foreground">{formatShortDateTime(appointment.scheduledAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <QuickActionGrid
        actions={[
          { href: "/diyetisyen/diyetler", icon: FilePenLine, title: "Diyet Yaz", description: "Tabloda diyet hazırla" },
          { href: "/diyetisyen/danisanlar", icon: Users, title: "Danışanlarım", description: "Takip et, ilerlemeyi gör" },
          { href: "/diyetisyen/paketler", icon: Package, title: "Paketlerim", description: "Paket ve seans tanımla" },
          { href: "/diyetisyen/randevular", icon: CalendarDays, title: "Randevular", description: "Takvimini yönet" },
          { href: "/diyetisyen/mesajlar", icon: MessageCircle, title: "Mesajlar", description: "Danışanlarınla yaz" },
          { href: "/diyetisyen/tarifler", icon: ChefHat, title: "Tariflerim", description: "Tarif ve besin ekle" },
          { href: "/diyetisyen/siparisler", icon: Receipt, title: "Siparişlerim", description: "Satışlarını ve kazancını gör" },
        ]}
      />
    </div>
  );
}
