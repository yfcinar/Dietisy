"use client";

import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { trpc } from "@/lib/trpc";
import { MessagesPage } from "@/components/messages/MessagesPage";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";

export default function DiyetisyenMesajlarPage() {
  const clientsQuery = trpc.dietitians.getMyClients.useQuery();

  return (
    <div>
      <PageHeader icon={MessageCircle} title="Mesajlar" description="Danışanlarınla mesajlaş." />
      {clientsQuery.isError && (
        <QueryErrorNotice message={clientsQuery.error.message} onRetry={() => clientsQuery.refetch()} />
      )}
      <MessagesPage counterparts={clientsQuery.data ?? []} />
    </div>
  );
}
