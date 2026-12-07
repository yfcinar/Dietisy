"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer, Send, UserPlus } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { localDateString } from "@/components/tracking/tracking-ui";
import { PlanSheet } from "./PlanSheet";
import { PlanNutrientAnalysisCard } from "./NutrientAnalysis";
import { formatAmount } from "./diet-plan-ui";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

// Plan kartı: başlık ve hedef kalori doğrudan düzenlenir; gönder / danışana ata eylemleri ve araçlar.
export function DietPlanBuilder({ planId }: { planId: string }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const planQuery = trpc.dietPlans.getById.useQuery({ id: planId });
  const clientsQuery = trpc.dietitians.getMyClients.useQuery();

  function refetchPlan() {
    utils.dietPlans.getById.invalidate({ id: planId });
    utils.dietPlans.analysis.invalidate();
    utils.dietPlans.listLibrary.invalidate();
  }

  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [confirmSend, setConfirmSend] = useState(false);
  const [assignClientId, setAssignClientId] = useState("");
  const [assignDate, setAssignDate] = useState(localDateString());
  const [newCalorieTarget, setNewCalorieTarget] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [duplicateResultId, setDuplicateResultId] = useState<string | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  const plan = planQuery.data;
  useEffect(() => {
    if (plan) {
      setTitle(plan.title);
      setTarget(plan.targetCalories ? String(plan.targetCalories) : "");
    }
  }, [plan?.id, plan?.title, plan?.targetCalories]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateMutation = trpc.dietPlans.update.useMutation({ onSuccess: refetchPlan });
  const sendMutation = trpc.dietPlans.send.useMutation({
    onSuccess: () => {
      setConfirmSend(false);
      refetchPlan();
    },
  });
  const assignMutation = trpc.dietPlans.assignToClient.useMutation({
    onSuccess: (created) => router.push(`/diyetisyen/diyetler/${created.id}`),
  });
  const saveTemplateMutation = trpc.dietPlans.saveAsTemplate.useMutation({
    onSuccess: () => {
      setTemplateName("");
      utils.dietPlans.listTemplates.invalidate();
    },
  });
  const duplicateMutation = trpc.dietPlans.duplicateForNewCalorieTarget.useMutation({
    onSuccess: (result) => {
      setDuplicateError(null);
      setDuplicateResultId(result.id);
    },
    onError: (err) => setDuplicateError(err.message),
  });

  if (planQuery.isLoading || !plan) {
    return <p className="text-muted-foreground">Plan yükleniyor...</p>;
  }
  const isDraft = plan.status === "DRAFT";
  const isLibrary = plan.clientId === null;
  const client = clientsQuery.data?.find((c) => c.id === plan.clientId);

  function saveHeader() {
    if (!plan) return;
    const nextTitle = title.trim();
    const nextTarget = target.trim() ? Number(target) : null;
    if (!nextTitle) {
      setTitle(plan.title);
      return;
    }
    if (nextTarget !== null && !(nextTarget > 0)) {
      setTarget(plan.targetCalories ? String(plan.targetCalories) : "");
      return;
    }
    if (nextTitle === plan.title && nextTarget === plan.targetCalories) return;
    updateMutation.mutate({ dietPlanId: plan.id, title: nextTitle, targetCalories: nextTarget });
  }

  return (
    <div className="space-y-5">
      <Card className="rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {isLibrary ? (
                <Badge variant="secondary">Serbest plan · danışansız</Badge>
              ) : (
                <Link
                  href={`/diyetisyen/danisanlar/${plan.clientId}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {client ? `${client.firstName} ${client.lastName}` : "Danışan"}
                </Link>
              )}
              {isDraft ? (
                <Badge variant="warning">{isLibrary ? "Taslak" : "Taslak — danışan henüz görmüyor"}</Badge>
              ) : (
                <Badge variant="success">{plan.status === "ACTIVE" ? "Danışana gönderildi — aktif" : "Tamamlandı"}</Badge>
              )}
            </div>
            <input
              value={title}
              aria-label="Plan başlığı"
              onChange={(event) => setTitle(event.target.value)}
              onBlur={saveHeader}
              onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              disabled={plan.status === "COMPLETED"}
              className="w-full rounded-xl border border-transparent bg-transparent px-2 py-1 font-display text-2xl font-extrabold tracking-tight text-foreground outline-none hover:border-border focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-2 text-sm text-muted-foreground">
              <label className="flex items-center gap-2">
                Hedef
                <input
                  type="number"
                  min="1"
                  value={target}
                  placeholder="kcal"
                  aria-label="Hedef kalori"
                  onChange={(event) => setTarget(event.target.value)}
                  onBlur={saveHeader}
                  onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
                  disabled={plan.status === "COMPLETED"}
                  className="h-8 w-24 rounded-md border border-transparent bg-transparent px-2 text-right tabular text-foreground outline-none hover:border-border focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                kcal / gün
              </label>
              <span>
                Plan toplamı: <b className="tabular text-foreground">{formatAmount(plan.totals.calories)}</b> kcal · P{" "}
                {formatAmount(plan.totals.protein)} · K {formatAmount(plan.totals.carbs)} · Y {formatAmount(plan.totals.fat)} g
              </span>
            </div>
            {updateMutation.error && <p className="px-2 text-sm text-destructive">{updateMutation.error.message}</p>}
          </div>

          <Button asChild variant="outline" className="rounded-full">
            <Link href={`/diyet-yazdir/${plan.id}`}>
              <Printer className="mr-2 h-4 w-4" /> Yazdır / PDF
            </Link>
          </Button>

          {isDraft && !isLibrary && (
            <div className="flex flex-wrap items-center gap-2">
              {confirmSend ? (
                <>
                  <span className="max-w-xs text-sm text-foreground/90">
                    Plan danışana gönderilecek ve önceki aktif planınız tamamlanacak. Emin misiniz?
                  </span>
                  <Button size="sm" disabled={sendMutation.isLoading} onClick={() => sendMutation.mutate({ dietPlanId: planId })}>
                    {sendMutation.isLoading ? "Gönderiliyor..." : "Evet, Gönder"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirmSend(false)}>
                    Vazgeç
                  </Button>
                </>
              ) : (
                <Button className="rounded-full" onClick={() => setConfirmSend(true)}>
                  <Send className="mr-2 h-4 w-4" /> Danışana Gönder
                </Button>
              )}
            </div>
          )}
        </div>
        {sendMutation.error && <p className="mt-2 text-sm text-destructive">{sendMutation.error.message}</p>}

        {/* Serbest plan: danışana atama (kopya üretir, serbest plan kütüphanede kalır) */}
        {isLibrary && (
          <div className="mt-4 flex flex-wrap items-end gap-3 border-t pt-4">
            <div className="space-y-1">
              <Label className="block text-xs">Bu planı danışana ata</Label>
              <select
                value={assignClientId}
                onChange={(event) => setAssignClientId(event.target.value)}
                aria-label="Danışan seç"
                className="h-10 w-60 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">{(clientsQuery.data?.length ?? 0) === 0 ? "Henüz danışanınız yok" : "Danışan seçin"}</option>
                {clientsQuery.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.firstName} {c.lastName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="block text-xs">Başlangıç</Label>
              <Input type="date" value={assignDate} onChange={(event) => setAssignDate(event.target.value)} className="w-40" />
            </div>
            <Button
              variant="secondary"
              className="rounded-full"
              disabled={!assignClientId || !assignDate || assignMutation.isLoading}
              onClick={() => assignMutation.mutate({ dietPlanId: planId, clientId: assignClientId, startDate: assignDate })}
            >
              <UserPlus className="mr-2 h-4 w-4" />
              {assignMutation.isLoading ? "Atanıyor..." : "Danışana ata (taslak)"}
            </Button>
            <p className="w-full text-xs text-muted-foreground">
              Danışan için ayrı bir taslak kopya oluşur; göndermeden danışan görmez. Bu serbest plan kütüphanende aynen kalır.
            </p>
            {assignMutation.error && <p className="w-full text-sm text-destructive">{assignMutation.error.message}</p>}
          </div>
        )}
      </Card>

      <PlanSheet plan={plan} isDraft={isDraft} onChanged={refetchPlan} />

      <PlanNutrientAnalysisCard planId={plan.id} />

      <Card className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-3xl bg-muted/30 p-4">
        <div className="space-y-1">
          <Label className="text-xs">Şablon olarak kaydet</Label>
          <div className="flex gap-2">
            <Input
              value={templateName}
              onChange={(event) => setTemplateName(event.target.value)}
              placeholder="örn. 1800 kcal hafif plan"
              className="w-56"
            />
            <Button
              variant="secondary"
              disabled={!templateName.trim() || saveTemplateMutation.isLoading}
              onClick={() => saveTemplateMutation.mutate({ dietPlanId: planId, name: templateName.trim() })}
            >
              {saveTemplateMutation.isLoading ? "Kaydediliyor..." : "Kaydet"}
            </Button>
          </div>
          {saveTemplateMutation.isSuccess && <p className="text-xs text-primary">Şablon kaydedildi.</p>}
          {saveTemplateMutation.error && <p className="text-xs text-destructive">{saveTemplateMutation.error.message}</p>}
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Farklı kaloriye ayarla (yeni plan)</Label>
          <div className="flex gap-2">
            <Input
              type="number"
              min="1"
              value={newCalorieTarget}
              onChange={(event) => setNewCalorieTarget(event.target.value)}
              placeholder="örn. 1600"
              className="w-32"
            />
            <Button
              variant="secondary"
              disabled={!newCalorieTarget || duplicateMutation.isLoading}
              onClick={() => duplicateMutation.mutate({ dietPlanId: planId, newTargetCalories: Number(newCalorieTarget) })}
            >
              {duplicateMutation.isLoading ? "Oluşturuluyor..." : "Oluştur"}
            </Button>
          </div>
          {duplicateError && <p className="text-xs text-destructive">{duplicateError}</p>}
          {duplicateResultId && (
            <p className="text-xs text-primary">
              Yeni plan oluşturuldu —{" "}
              <Link href={`/diyetisyen/diyetler/${duplicateResultId}`} className="font-semibold underline">
                aç
              </Link>
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
