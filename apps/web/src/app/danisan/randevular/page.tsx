"use client";

import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import Link from "next/link";
import { useState } from "react";
import { APPOINTMENT_TYPE_LABELS, SESSION_MODE_LABELS, type AppointmentType } from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

export default function DanisanRandevularPage() {
  const utils = trpc.useUtils();
  const appointmentsQuery = trpc.appointments.listForClient.useQuery();
  const dietitiansQuery = trpc.clients.getMyDietitians.useQuery();
  const [dietitianId, setDietitianId] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [type, setType] = useState<AppointmentType>("ONLINE");
  const balanceQuery = trpc.appointments.sessionBalance.useQuery({ dietitianId }, { enabled: !!dietitianId });
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = trpc.appointments.create.useMutation({
    onSuccess: () => {
      setFormError(null);
      setScheduledAt("");
      utils.appointments.listForClient.invalidate();
      utils.appointments.sessionBalance.invalidate();
    },
    onError: (err) => setFormError(err.message),
  });

  const cancelMutation = trpc.appointments.cancel.useMutation({
    onSuccess: () => {
      utils.appointments.listForClient.invalidate();
      utils.appointments.sessionBalance.invalidate();
    },
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    createMutation.mutate({ dietitianId, scheduledAt, type });
  }

  const dietitians = dietitiansQuery.data ?? [];

  return (
    <div>
      <PageHeader icon={CalendarDays} title="Randevularım" description="Randevu al, yaklaşan ve geçmiş randevularını gör." />

      {dietitians.length === 0 ? (
        <div className="mb-8">
          <EmptyState
            icon={CalendarDays}
            title="Önce bir diyetisyene bağlan"
            description="Randevu talep edebilmek için bir diyetisyenin paketini satın almış olmalısın."
            action={
              <Button asChild>
                <Link href="/diyetisyenler">Diyetisyen keşfet</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mb-8 flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-5 shadow-sm">
          <div className="space-y-1.5">
            <Label>Diyetisyen</Label>
            <Select required value={dietitianId} onValueChange={setDietitianId}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Seçin" />
              </SelectTrigger>
              <SelectContent>
                {dietitians.map((dietitian) => (
                  <SelectItem key={dietitian.id} value={dietitian.id}>
                    {dietitian.firstName} {dietitian.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Tarih/Saat</Label>
            <Input
              required
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              className="w-56"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Görüşme Türü</Label>
            <Select value={type} onValueChange={(value) => setType(value as AppointmentType)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(APPOINTMENT_TYPE_LABELS) as AppointmentType[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {APPOINTMENT_TYPE_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={createMutation.isLoading}>
            {createMutation.isLoading ? "Talep ediliyor..." : "Randevu Talep Et"}
          </Button>
          {balanceQuery.data?.hasPackages && (
            <ul className="w-full space-y-1 text-sm text-foreground/90">
              {balanceQuery.data.packages.map((pkg) => (
                <li key={pkg.orderId}>
                  {pkg.packageTitle} ({SESSION_MODE_LABELS[pkg.sessionMode]}):{" "}
                  {pkg.expired
                    ? "süresi doldu"
                    : pkg.remaining === null
                      ? "sınırsız görüşme"
                      : `${pkg.remaining}/${pkg.sessionCount} görüşme hakkı kaldı`}
                  {!pkg.expired && ` · ${new Date(pkg.validUntil).toLocaleDateString("tr-TR")} tarihine kadar geçerli`}
                </li>
              ))}
            </ul>
          )}
          {formError && <p className="w-full text-sm text-destructive">{formError}</p>}
        </form>
      )}

      {appointmentsQuery.isError && (
        <QueryErrorNotice message={appointmentsQuery.error.message} onRetry={() => appointmentsQuery.refetch()} />
      )}

      <h2 className="mb-3 text-lg font-semibold text-foreground">Randevuların</h2>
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
                <div className="flex items-center gap-2">
                  <Badge variant={STATUS_VARIANTS[appointment.status] ?? "secondary"}>{STATUS_LABELS[appointment.status]}</Badge>
                  {appointment.status === "SCHEDULED" && (
                    <Button variant="outline" size="sm" onClick={() => cancelMutation.mutate({ id: appointment.id })}>
                      İptal Et
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      {appointmentsQuery.data?.length === 0 && (
        <EmptyState icon={CalendarDays} title="Henüz randevunuz yok" description="Yukarıdan bir randevu talep edebilirsiniz." />
      )}
    </div>
  );
}
