"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FilePenLine, FolderOpen, Users } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { localDateString } from "@/components/tracking/tracking-ui";
import { EmptyState } from "@/components/EmptyState";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { TemplatePicker } from "@/components/diet-plans/TemplatePicker";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const STATUS_LABELS = { DRAFT: "Taslak", ACTIVE: "Aktif", COMPLETED: "Tamamlandı", ARCHIVED: "Arşiv" } as const;

// Diyet yazma merkezi: danışanı olmasa da diyet yazılabilir (serbest plan); sonra istenen danışana atanır.
export default function DiyetlerPage() {
  const router = useRouter();
  const libraryQuery = trpc.dietPlans.listLibrary.useQuery();
  const clientsQuery = trpc.dietitians.getMyClients.useQuery();
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");

  const createMutation = trpc.dietPlans.create.useMutation({
    onSuccess: (plan) => router.push(`/diyetisyen/diyetler/${plan.id}`),
  });

  const clients = clientsQuery.data ?? [];
  const library = libraryQuery.data ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        icon={FilePenLine}
        title="Diyet Yaz"
        description="Danışanın olmasa da diyet yazabilirsin. Planı kütüphanene kaydet, hazır olunca bir danışana ata."
      />

      <Card className="rounded-3xl p-5 sm:p-6">
        <h2 className="mb-1 font-display text-xl font-bold">Yeni diyet</h2>
        <p className="mb-4 text-sm text-muted-foreground">Başlık ver, tabloda günleri ve öğünleri doldur.</p>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            createMutation.mutate({
              title: title.trim(),
              startDate: localDateString(),
              targetCalories: target ? Number(target) : undefined,
            });
          }}
        >
          <div className="min-w-[14rem] flex-1 space-y-1">
            <Label htmlFor="new-title">Diyet adı</Label>
            <Input id="new-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="örn. 1800 kcal dengeli plan" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="new-target">Hedef kalori (opsiyonel)</Label>
            <Input id="new-target" type="number" min="1" value={target} onChange={(event) => setTarget(event.target.value)} className="w-40" />
          </div>
          <Button type="submit" size="lg" className="rounded-full" disabled={!title.trim() || createMutation.isLoading}>
            {createMutation.isLoading ? "Oluşturuluyor..." : "Tabloyu Aç"}
          </Button>
        </form>
        {createMutation.error && <p className="mt-2 text-sm text-destructive">{createMutation.error.message}</p>}
      </Card>

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold">
          <FolderOpen className="h-5 w-5 text-primary" /> Plan kütüphanem
        </h2>
        {libraryQuery.isError && <QueryErrorNotice message={libraryQuery.error.message} onRetry={() => libraryQuery.refetch()} />}
        {libraryQuery.data && library.length === 0 && (
          <EmptyState
            icon={FilePenLine}
            title="Kütüphanen boş"
            description="Yukarıdan ilk diyetini yaz; danışanına atamadan da kaydedilir."
          />
        )}
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {library.map((plan) => (
            <li key={plan.id}>
              <Link href={`/diyetisyen/diyetler/${plan.id}`}>
                <Card className="flex h-full flex-col gap-2 rounded-3xl p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/10">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">{STATUS_LABELS[plan.status]}</Badge>
                    <span className="text-xs text-muted-foreground">{plan.startDate}</span>
                  </div>
                  <p className="font-display text-lg font-bold leading-tight">{plan.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {plan.targetCalories ? `Hedef ${plan.targetCalories} kcal` : "Hedef kalori yok"}
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <TemplatePicker onApplied={(planId) => router.push(`/diyetisyen/diyetler/${planId}`)} />
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold">
          <Users className="h-5 w-5 text-primary" /> Danışanlar için diyet
        </h2>
        {clientsQuery.data && clients.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Henüz danışanın yok; serbest plan yazıp sonra atayabilirsin.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {clients.map((client) => (
              <li key={client.id}>
                <Link
                  href={`/diyetisyen/danisanlar/${client.id}/plan-olustur`}
                  className="inline-block rounded-full border bg-card px-4 py-2 text-sm font-medium text-primary shadow-sm transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  {client.firstName} {client.lastName} için yaz →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
