"use client";

import { CheckCircle2, Clock, Receipt, Wallet } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatTile } from "@/components/dashboard/StatTile";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { Card } from "@/components/ui/card";

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Bekliyor",
  PAID: "Ödendi",
  CANCELLED: "İptal Edildi",
  REFUNDED: "İade Edildi",
};

const STATUS_VARIANTS: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  PENDING: "warning",
  PAID: "success",
  CANCELLED: "destructive",
  REFUNDED: "secondary",
};

export default function SiparislerPage() {
  const ordersQuery = trpc.orders.listForDietitian.useQuery();
  const orders = ordersQuery.data ?? [];
  const totalEarnings = orders
    .filter((order) => order.status === "PAID")
    .reduce((sum, order) => sum + order.dietitianPayoutAmount, 0);

  return (
    <div>
      <PageHeader icon={Receipt} title="Siparişlerim" description="Satışlarını, komisyonu ve kazancını takip et." />

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatTile icon={Wallet} label="Toplam kazanç" value={`${totalEarnings.toFixed(2)} TRY`} hint="Ödenen siparişlerden" tone="success" />
        <StatTile icon={CheckCircle2} label="Ödenen sipariş" value={orders.filter((o) => o.status === "PAID").length} />
        <StatTile icon={Clock} label="Bekleyen sipariş" value={orders.filter((o) => o.status === "PENDING").length} tone="warning" />
      </div>

      {ordersQuery.isLoading && <p className="text-muted-foreground">Yükleniyor...</p>}
      {ordersQuery.isError && (
        <QueryErrorNotice message={ordersQuery.error.message} onRetry={() => ordersQuery.refetch()} />
      )}
      {orders.length === 0 && !ordersQuery.isLoading && !ordersQuery.isError && (
        <EmptyState title="Henüz siparişiniz yok" />
      )}

      <ul className="space-y-3">
        {orders.map((order) => (
          <li key={order.id}>
            <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex min-w-0 items-center gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Receipt className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{order.packageTitle}</p>
                  <p className="text-sm text-muted-foreground">
                    {order.counterpartFirstName} {order.counterpartLastName} ·{" "}
                    {new Date(order.createdAt).toLocaleString("tr-TR")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Badge variant={STATUS_VARIANTS[order.status] ?? "secondary"}>{STATUS_LABELS[order.status]}</Badge>
                <p className="text-lg font-bold text-foreground">
                  {order.dietitianPayoutAmount} <span className="text-sm font-medium text-muted-foreground">{order.currency}</span>
                </p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
