"use client";

import { Package as PackageIcon, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CreatePackageInputSchema,
  UpdatePackageInputSchema,
  type CreatePackageInput,
  SESSION_MODE_LABELS,
  type Package,
  type SessionMode,
  type UpdatePackageInput,
} from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

function EditPackageForm({ pkg, onDone }: { pkg: Package; onDone: () => void }) {
  const utils = trpc.useUtils();
  const [formError, setFormError] = useState<string | null>(null);

  const updateMutation = trpc.packages.update.useMutation({
    onSuccess: () => {
      setFormError(null);
      utils.packages.list.invalidate();
      onDone();
    },
    onError: (err) => setFormError(err.message),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdatePackageInput>({
    resolver: zodResolver(UpdatePackageInputSchema),
    defaultValues: {
      id: pkg.id,
      title: pkg.title,
      description: pkg.description ?? undefined,
      durationDays: pkg.durationDays,
      sessionCount: pkg.sessionCount ?? undefined,
      sessionMode: pkg.sessionMode,
      price: pkg.price,
    },
  });

  async function onSubmit(values: UpdatePackageInput) {
    setFormError(null);
    await updateMutation.mutateAsync(values);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="w-full rounded-md border border-primary/20 bg-accent p-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`edit-title-${pkg.id}`}>Başlık</Label>
          <Input id={`edit-title-${pkg.id}`} {...register("title")} />
          {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`edit-price-${pkg.id}`}>Fiyat (TRY)</Label>
          <Input id={`edit-price-${pkg.id}`} type="number" min="1" {...register("price")} />
          {errors.price && <p className="text-sm text-destructive">{errors.price.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`edit-duration-${pkg.id}`}>Süre (gün)</Label>
          <Input id={`edit-duration-${pkg.id}`} type="number" min="1" {...register("durationDays")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`edit-session-${pkg.id}`}>Görüşme Sayısı (opsiyonel)</Label>
          <Input id={`edit-session-${pkg.id}`} type="number" min="1" {...register("sessionCount")} />
        </div>
          <div className="space-y-1.5">
            <Label htmlFor={`edit-mode-${pkg.id}`}>Görüşme Türü</Label>
            <select
              id={`edit-mode-${pkg.id}`}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm"
              {...register("sessionMode")}
            >
              {(Object.keys(SESSION_MODE_LABELS) as SessionMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {SESSION_MODE_LABELS[mode]}
                </option>
              ))}
            </select>
          </div>
      </div>
      <div className="mt-3 space-y-1.5">
        <Label htmlFor={`edit-description-${pkg.id}`}>Açıklama (opsiyonel)</Label>
        <Textarea id={`edit-description-${pkg.id}`} rows={2} {...register("description")} />
      </div>
      {formError && <p className="mt-2 text-sm text-destructive">{formError}</p>}
      <div className="mt-3 flex gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Kaydediliyor..." : "Kaydet"}
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          İptal
        </Button>
      </div>
    </form>
  );
}

export default function PaketlerPage() {
  const utils = trpc.useUtils();
  const packagesQuery = trpc.packages.list.useQuery();
  const [formError, setFormError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const createMutation = trpc.packages.create.useMutation({
    onSuccess: () => {
      reset();
      setFormError(null);
      utils.packages.list.invalidate();
    },
    onError: (err) => setFormError(err.message),
  });

  const toggleActiveMutation = trpc.packages.update.useMutation({
    onSuccess: () => utils.packages.list.invalidate(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreatePackageInput>({
    resolver: zodResolver(CreatePackageInputSchema),
    defaultValues: { currency: "TRY", sessionMode: "BOTH" },
  });

  async function onSubmit(values: CreatePackageInput) {
    setFormError(null);
    await createMutation.mutateAsync(values);
  }

  return (
    <div>
      <PageHeader icon={PackageIcon} title="Paketlerim" description="Satışa sunduğun paketleri, seans haklarını ve fiyatları yönet." />

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="space-y-4 lg:col-span-3">
          {packagesQuery.isError && (
            <QueryErrorNotice message={packagesQuery.error.message} onRetry={() => packagesQuery.refetch()} />
          )}
          {packagesQuery.data && packagesQuery.data.length === 0 && (
            <EmptyState
              icon={PackageIcon}
              title="Henüz paketin yok"
              description="Sağdaki formdan ilk paketini oluştur; danışanlar diyetisyen sayfanda görür."
            />
          )}
          {packagesQuery.data?.map((pkg) =>
            editingId === pkg.id ? (
              <Card key={pkg.id} className="p-4">
                <EditPackageForm pkg={pkg} onDone={() => setEditingId(null)} />
              </Card>
            ) : (
              <Card key={pkg.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <PackageIcon className="h-6 w-6" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-foreground">{pkg.title}</p>
                      <Badge variant={pkg.isActive ? "success" : "secondary"}>{pkg.isActive ? "Aktif" : "Pasif"}</Badge>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant="outline" className="font-normal">
                        {pkg.durationDays} gün
                      </Badge>
                      {pkg.sessionCount ? (
                        <Badge variant="outline" className="font-normal">
                          {pkg.sessionCount} görüşme
                        </Badge>
                      ) : null}
                      <Badge variant="outline" className="font-normal">
                        {SESSION_MODE_LABELS[pkg.sessionMode]}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="text-2xl font-bold text-foreground">
                    {pkg.price} <span className="text-sm font-medium text-muted-foreground">{pkg.currency}</span>
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEditingId(pkg.id)}>
                      Düzenle
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleActiveMutation.mutate({ id: pkg.id, isActive: !pkg.isActive })}
                    >
                      {pkg.isActive ? "Pasife Al" : "Aktifleştir"}
                    </Button>
                  </div>
                </div>
              </Card>
            ),
          )}
        </section>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm lg:sticky lg:top-24 lg:col-span-2 lg:self-start"
        >
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Plus className="h-5 w-5 text-primary" />
            Yeni paket
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="title">Başlık</Label>
              <Input id="title" {...register("title")} />
              {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="price">Fiyat (TRY)</Label>
              <Input id="price" type="number" min="1" {...register("price")} />
              {errors.price && <p className="text-sm text-destructive">{errors.price.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="durationDays">Süre (gün)</Label>
              <Input id="durationDays" type="number" min="1" {...register("durationDays")} />
              {errors.durationDays && <p className="text-sm text-destructive">{errors.durationDays.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sessionCount">Görüşme sayısı (opsiyonel)</Label>
              <Input id="sessionCount" type="number" min="1" {...register("sessionCount")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sessionMode">Görüşme türü</Label>
              <select
                id="sessionMode"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm"
                {...register("sessionMode")}
              >
                {(Object.keys(SESSION_MODE_LABELS) as SessionMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {SESSION_MODE_LABELS[mode]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Açıklama (opsiyonel)</Label>
            <Textarea id="description" rows={3} {...register("description")} />
          </div>
          {formError && <p className="text-sm text-destructive">{formError}</p>}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Oluşturuluyor..." : "Paket oluştur"}
          </Button>
        </form>
      </div>
    </div>
  );
}
