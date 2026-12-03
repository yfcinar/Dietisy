"use client";

import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { trpc } from "@/lib/trpc";
import { MessagesPage } from "@/components/messages/MessagesPage";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";

export default function DanisanMesajlarPage() {
  const dietitiansQuery = trpc.clients.getMyDietitians.useQuery();

  return (
    <div>
      <PageHeader icon={MessageCircle} title="Mesajlar" description="Diyetisyeninle güvenli mesajlaşma." />
      {dietitiansQuery.isError && (
        <QueryErrorNotice message={dietitiansQuery.error.message} onRetry={() => dietitiansQuery.refetch()} />
      )}
      <MessagesPage counterparts={dietitiansQuery.data ?? []} />
    </div>
  );
}
