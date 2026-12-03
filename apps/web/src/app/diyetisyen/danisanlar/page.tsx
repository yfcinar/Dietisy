"use client";

import { Activity, FilePenLine, Users } from "lucide-react";
import { resolveAvatarUrl } from "@/components/profile/AvatarUploader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/PageHeader";
import { useState } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function DanisanlarPage() {
  const utils = trpc.useUtils();
  const clientsQuery = trpc.dietitians.getMyClients.useQuery();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const linkMutation = trpc.clients.linkToDietitian.useMutation({
    onSuccess: () => {
      setEmail("");
      setError(null);
      utils.dietitians.getMyClients.invalidate();
    },
    onError: (err) => setError(err.message),
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    linkMutation.mutate({ clientEmail: email });
  }

  return (
    <div>
      <PageHeader icon={Users} title="Danışanlarım" description="Danışanlarını takip et, diyet yaz, ilerlemelerini izle." />

      <form onSubmit={handleSubmit} className="mb-8 flex max-w-md gap-2">
        <Input
          type="email"
          required
          placeholder="Danışan e-postası"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="flex-1"
        />
        <Button type="submit" disabled={linkMutation.isLoading}>
          {linkMutation.isLoading ? "Ekleniyor..." : "Ekle"}
        </Button>
      </form>
      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}

      {clientsQuery.isLoading && <p className="text-muted-foreground">Yükleniyor...</p>}
      {clientsQuery.isError && (
        <QueryErrorNotice message={clientsQuery.error.message} onRetry={() => clientsQuery.refetch()} />
      )}
      {clientsQuery.data && clientsQuery.data.length === 0 && (
        <EmptyState title="Henüz danışanınız yok" description="Yukarıdan e-posta ile ekleyebilirsiniz." />
      )}

      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {clientsQuery.data?.map((client) => (
          <li key={client.id}>
            <Card className="flex h-full flex-col gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/10">
              <Link href={`/diyetisyen/danisanlar/${client.id}`} className="flex items-center gap-4">
                <Avatar className="h-14 w-14">
                  {client.avatarUrl && <AvatarImage src={resolveAvatarUrl(client.avatarUrl) ?? undefined} alt="" />}
                  <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
                    {client.firstName[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    {client.firstName} {client.lastName}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{client.email}</p>
                  <Badge variant="secondary" className="mt-1 font-normal">
                    {client.linkSource === "MARKETPLACE" ? "Paket satın aldı" : "Elle eklendi"}
                  </Badge>
                </div>
              </Link>
              <div className="mt-auto flex gap-2 border-t pt-4">
                <Button size="sm" className="flex-1" asChild>
                  <Link href={`/diyetisyen/danisanlar/${client.id}/plan-olustur`}>
                    <FilePenLine className="mr-1.5 h-4 w-4" />
                    Plan Oluştur
                  </Link>
                </Button>
                <Button variant="outline" size="sm" className="flex-1" asChild>
                  <Link href={`/diyetisyen/danisanlar/${client.id}`}>
                    <Activity className="mr-1.5 h-4 w-4" />
                    Takip
                  </Link>
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
