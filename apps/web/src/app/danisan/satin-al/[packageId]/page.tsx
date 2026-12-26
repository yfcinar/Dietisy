"use client";

import { ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { SESSION_MODE_LABELS } from "@dietisy/shared";
import { trpc } from "@/lib/trpc";
import { ONLINE_PAYMENTS_ENABLED } from "@/lib/features";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SatinAlPage() {
  const params = useParams<{ packageId: string }>();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const packageQuery = trpc.packages.getById.useQuery({ id: params.packageId });

  const createOrderMutation = trpc.orders.create.useMutation({
    onError: (err) => setError(err.message),
  });
  const initiatePaymentMutation = trpc.payments.initiate.useMutation({
    onError: (err) => setError(err.message),
  });

  async function handlePurchase() {
    setError(null);
    try {
      const order = await createOrderMutation.mutateAsync({ packageId: params.packageId });
      const { checkoutUrl } = await initiatePaymentMutation.mutateAsync({ orderId: order.id });
      router.push(checkoutUrl);
    } catch {
      // Hata mesajı zaten onError ile state'e yazıldı.
    }
  }

  if (packageQuery.isLoading) {
    return <p className="text-muted-foreground">Yükleniyor...</p>;
  }
  if (packageQuery.isError) {
    return <QueryErrorNotice message={packageQuery.error.message} onRetry={() => packageQuery.refetch()} />;
  }
  if (!packageQuery.data) {
    return <p className="text-muted-foreground">Paket bulunamadı.</p>;
  }

  const pkg = packageQuery.data;
  const isSubmitting = createOrderMutation.isLoading || initiatePaymentMutation.isLoading;

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader icon={ShoppingBag} title="Satın Alma Onayı" description="Paket bilgilerini kontrol et ve satın almayı tamamla." />

      <Card className="p-4">
        <p className="font-medium text-foreground">{pkg.title}</p>
        <p className="text-sm text-muted-foreground">
          {pkg.dietitianFirstName} {pkg.dietitianLastName}
          {pkg.dietitianTitle ? ` · ${pkg.dietitianTitle}` : ""}
        </p>
        <p className="mt-2 text-sm text-foreground/90">
          {pkg.durationDays} gün{pkg.sessionCount ? ` · ${pkg.sessionCount} görüşme` : ""} · {SESSION_MODE_LABELS[pkg.sessionMode]}
        </p>
        {pkg.description && <p className="mt-2 text-sm text-foreground/90">{pkg.description}</p>}
        <p className="mt-4 text-xl font-semibold text-foreground">
          {pkg.price} {pkg.currency}
        </p>
      </Card>

      <Button className="mt-6 w-full" disabled={!ONLINE_PAYMENTS_ENABLED || isSubmitting} onClick={handlePurchase}>
        {!ONLINE_PAYMENTS_ENABLED ? "Online ödeme yakında" : isSubmitting ? "Yönlendiriliyor..." : "Satın Al"}
      </Button>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
    </div>
  );
}
