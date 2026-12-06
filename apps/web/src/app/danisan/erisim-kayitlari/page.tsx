"use client";

import Link from "next/link";
import { DATA_ACCESS_RESOURCE_LABELS } from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { formatDateTime } from "@/components/account/account-ui";
import { EmptyState } from "@/components/EmptyState";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { Badge } from "@/components/ui/badge";

export default function ErisimKayitlariPage() {
  const logQuery = trpc.account.myAccessLog.useQuery();

  if (logQuery.isLoading) {
    return <p className="text-muted-foreground">Yükleniyor...</p>;
  }
  if (logQuery.isError) {
    return <QueryErrorNotice message={logQuery.error.message} onRetry={() => logQuery.refetch()} />;
  }

  const entries = logQuery.data ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-3xl font-extrabold text-foreground">Verilerime kim baktı?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Diyetisyeninizin sağlık verilerinize eriştiği anlar burada listelenir (en yeni üstte, son 100 kayıt). Aynı veriye
          10 dakika içindeki tekrar bakışlar tek kayıt sayılır. Kayıtlar 2 yıl saklanır.
        </p>
      </div>

      {entries.length === 0 ? (
        <EmptyState title="Henüz erişim kaydı yok" description="Diyetisyeniniz verilerinize baktığında burada görünür." />
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-sm">
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span>
                <span className="font-medium text-foreground">{entry.actorName}</span>{" "}
                <Badge variant="secondary">{entry.actorRole === "ADMIN" ? "Yönetici" : "Diyetisyen"}</Badge>
                <span className="ml-2 text-muted-foreground">{DATA_ACCESS_RESOURCE_LABELS[entry.resource]}</span>
              </span>
              <span className="text-muted-foreground">{formatDateTime(entry.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}

      <Link href="/danisan/profil" className="inline-block text-sm font-medium text-primary hover:underline">
        ← Profilime dön
      </Link>
    </div>
  );
}
