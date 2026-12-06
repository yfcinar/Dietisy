"use client";

import { useState } from "react";
import { CheckCircle2, Mail, RotateCcw } from "lucide-react";
import { CONTACT_TOPIC_LABELS } from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { PageHeader } from "@/components/layout/PageHeader";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AdminIletisimPage() {
  const utils = trpc.useUtils();
  const [onlyOpen, setOnlyOpen] = useState(true);
  const listQuery = trpc.admin.contact.list.useQuery({ onlyOpen, limit: 50 });
  const handledMutation = trpc.admin.contact.setHandled.useMutation({
    onSuccess: () => utils.admin.contact.list.invalidate(),
  });

  const messages = listQuery.data ?? [];

  return (
    <div>
      <PageHeader
        icon={Mail}
        title="İletişim Mesajları"
        description="Ziyaretçilerin iletişim formundan gönderdiği mesajlar. Yanıtlamak için e-postaya tıkla."
        actions={
          <Button variant="outline" size="sm" onClick={() => setOnlyOpen((value) => !value)}>
            {onlyOpen ? "Çözülenleri de göster" : "Yalnızca açık olanlar"}
          </Button>
        }
      />

      {listQuery.isError && <QueryErrorNotice message={listQuery.error.message} onRetry={() => listQuery.refetch()} />}
      {listQuery.data && messages.length === 0 && (
        <EmptyState icon={Mail} title={onlyOpen ? "Açık mesaj yok" : "Henüz mesaj yok"} description="Yeni mesajlar burada listelenir." />
      )}

      <ul className="space-y-4">
        {messages.map((message) => (
          <li key={message.id}>
            <Card className="space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-foreground">{message.name}</p>
                  <a href={`mailto:${message.email}`} className="text-sm text-primary hover:underline">
                    {message.email}
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{CONTACT_TOPIC_LABELS[message.topic]}</Badge>
                  <Badge variant={message.handledAt ? "success" : "warning"}>{message.handledAt ? "Çözüldü" : "Açık"}</Badge>
                  <span className="text-xs text-muted-foreground">{new Date(message.createdAt).toLocaleString("tr-TR")}</span>
                </div>
              </div>
              <p className="whitespace-pre-wrap rounded-2xl bg-muted/50 p-4 text-sm text-foreground/90">{message.message}</p>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant={message.handledAt ? "outline" : "default"}
                  disabled={handledMutation.isLoading}
                  onClick={() => handledMutation.mutate({ id: message.id, handled: !message.handledAt })}
                >
                  {message.handledAt ? (
                    <>
                      <RotateCcw className="mr-1.5 h-4 w-4" />
                      Yeniden aç
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                      Çözüldü işaretle
                    </>
                  )}
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
