"use client";

import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { trpc } from "@/lib/trpc";
import { APPOINTMENT_TYPE_LABELS, type AppointmentStatus } from "@fit-sihirbaz/shared";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const STATUS_VARIANTS: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  SCHEDULED: "warning",
  COMPLETED: "success",
  CANCELLED: "destructive",
  NO_SHOW: "secondary",
};

const STATUS_LABELS: Record<string, string> = {
  SCHEDULED: "Planlandı",
  COMPLETED: "Tamamlandı",
  CANCELLED: "İptal Edildi",
  NO_SHOW: "Gelinmedi",
};

export default function DiyetisyenRandevularPage() {
  const utils = trpc.useUtils();
  const appointmentsQuery = trpc.appointments.listForDietitian.useQuery();

  const updateStatusMutation = trpc.appointments.updateStatus.useMutation({
    onSuccess: () => utils.appointments.listForDietitian.invalidate(),
  });

  function setStatus(id: string, status: AppointmentStatus) {
    updateStatusMutation.mutate({ id, status });
  }

  return (
    <div>
      <PageHeader icon={CalendarDays} title="Randevu Takvimi" description="Randevuları gör, onayla ve yönet." />

      {appointmentsQuery.isError && (
        <QueryErrorNotice message={appointmentsQuery.error.message} onRetry={() => appointmentsQuery.refetch()} />
      )}

      <ul className="space-y-3">
        {appointmentsQuery.data?.map((appointment) => {
          const date = new Date(appointment.scheduledAt);
          return (
            <li key={appointment.id}>
              <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <span className="text-xl font-bold leading-none">{date.getDate()}</span>
                    <span className="text-xs font-medium uppercase">{date.toLocaleDateString("tr-TR", { month: "short" })}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {appointment.counterpartFirstName} {appointment.counterpartLastName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {date.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} ·{" "}
                      {APPOINTMENT_TYPE_LABELS[appointment.type]}
                      {appointment.packageTitle ? ` · ${appointment.packageTitle}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={STATUS_VARIANTS[appointment.status] ?? "secondary"}>{STATUS_LABELS[appointment.status]}</Badge>
                  {appointment.status === "SCHEDULED" && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => setStatus(appointment.id, "COMPLETED")}>
                        Tamamlandı
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setStatus(appointment.id, "NO_SHOW")}>
                        Gelinmedi
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setStatus(appointment.id, "CANCELLED")}>
                        İptal Et
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      {appointmentsQuery.data?.length === 0 && (
        <EmptyState icon={CalendarDays} title="Henüz randevunuz yok" description="Danışanlar randevu aldığında burada görünür." />
      )}
    </div>
  );
}
