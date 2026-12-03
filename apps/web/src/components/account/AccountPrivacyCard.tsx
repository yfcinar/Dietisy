"use client";

import Link from "next/link";
import { useState } from "react";
import { ACCOUNT_DELETION_GRACE_DAYS } from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { DELETE_CONFIRM_WORD, downloadJson, formatLongDate, isDeleteConfirmed } from "./account-ui";

// KVKK m.11 hakları: verilerimi indir, kim baktı (danışan), hesabımı sil (30 gün bekleme).
export function AccountPrivacyCard() {
  const user = useAuthStore((state) => state.user);
  const isDietitian = user?.role === "DIETITIAN";
  const isClient = user?.role === "CLIENT";

  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");

  const preflightQuery = trpc.account.deletionPreflight.useQuery(undefined, { enabled: open && isDietitian });
  const exportMutation = trpc.account.exportData.useMutation({
    onSuccess: (result) => {
      downloadJson(`fit-sihirbaz-verilerim-${result.generatedAt.slice(0, 10)}.json`, result);
    },
  });
  const requestMutation = trpc.account.requestDeletion.useMutation({
    onSuccess: (status) => {
      useAuthStore.setState((state) => ({
        user: state.user ? { ...state.user, deletionScheduledFor: status.deletionScheduledFor } : state.user,
      }));
      setOpen(false);
      setPassword("");
      setConfirmText("");
    },
  });

  const scheduledFor = user?.deletionScheduledFor;
  const blockers = preflightQuery.data?.blockers ?? [];
  const blocked = isDietitian && (preflightQuery.isLoading || blockers.length > 0);
  const canSubmit = isDeleteConfirmed(confirmText) && password.length > 0 && !blocked && !requestMutation.isLoading;

  return (
    <Card className="space-y-6 p-4">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Verilerim ve gizlilik (KVKK)</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Kişisel verilerinizin bir kopyasını alabilir veya hesabınızın silinmesini isteyebilirsiniz.
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Verilerimi indir</p>
        <p className="text-sm text-muted-foreground">Hesabınızdaki tüm kayıtlarınızı JSON dosyası olarak indirir.</p>
        <Button type="button" variant="outline" size="sm" disabled={exportMutation.isLoading} onClick={() => exportMutation.mutate()}>
          {exportMutation.isLoading ? "Hazırlanıyor..." : "Verilerimi indir"}
        </Button>
        {exportMutation.error && <p className="text-sm text-destructive">{exportMutation.error.message}</p>}
      </div>

      {isClient && (
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">Verilerime kim baktı?</p>
          <p className="text-sm text-muted-foreground">Diyetisyeninizin sağlık verilerinize ne zaman eriştiğini görün.</p>
          <Link href="/danisan/erisim-kayitlari" className="text-sm font-medium text-primary hover:underline">
            Erişim kayıtlarını gör →
          </Link>
        </div>
      )}

      <div className="space-y-2 border-t pt-4">
        <p className="text-sm font-medium text-destructive">Hesabımı sil</p>
        {scheduledFor ? (
          <p className="text-sm text-muted-foreground">
            Hesabınız {formatLongDate(scheduledFor)} tarihinde kalıcı olarak silinecek. Üstteki uyarıdan vazgeçebilirsiniz.
          </p>
        ) : !open ? (
          <>
            <p className="text-sm text-muted-foreground">
              Silme isteğinden sonra {ACCOUNT_DELETION_GRACE_DAYS} gün içinde vazgeçebilirsiniz; süre dolunca işlem geri
              alınamaz.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
              Hesabımı silmek istiyorum
            </Button>
          </>
        ) : (
          <form
            className="space-y-3 rounded-md border border-destructive/40 p-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSubmit) requestMutation.mutate({ password });
            }}
          >
            <div className="space-y-1 text-sm text-foreground/90">
              <p className="font-medium">Neler olacak?</p>
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>
                  Hesabınız hemen silinmez; <strong>{ACCOUNT_DELETION_GRACE_DAYS} gün</strong> boyunca giriş yapıp
                  vazgeçebilirsiniz.
                </li>
                {isClient ? (
                  <>
                    <li>Süre dolunca ilerleme/ölçüm kayıtlarınız, fotoğraflarınız, yemek ve su günlüğünüz kalıcı silinir.</li>
                    <li>
                      Ad, e-posta, telefon ve profil bilgileriniz silinir. Diyet planlarınız ve mesajlarınız diyetisyende
                      kimliksiz kalır; ödeme kayıtları yasal saklama için tutulur.
                    </li>
                    <li>Değişim vitrini izinleriniz hemen geri çekilir.</li>
                  </>
                ) : (
                  <>
                    <li>Süre dolunca kimlik, lisans ve iletişim bilgileriniz silinir; profiliniz pazaryerinden kalkar.</li>
                    <li>Makaleleriniz yayından kaldırılır, paketleriniz kapanır; ödeme kayıtları yasal saklama için tutulur.</li>
                    <li>Bekleme sürecinde yeni paket satamazsınız.</li>
                  </>
                )}
              </ul>
            </div>

            {isDietitian && preflightQuery.isLoading && <p className="text-sm text-muted-foreground">Kontrol ediliyor...</p>}
            {isDietitian && blockers.length > 0 && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <p className="font-medium">Şu an silinemiyor:</p>
                <ul className="list-disc pl-5">
                  {blockers.map((blocker) => (
                    <li key={blocker.code}>{blocker.message}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="delete-password">Şifreniz</Label>
              <Input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="delete-confirm">Onaylamak için “{DELETE_CONFIRM_WORD}” yazın</Label>
              <Input
                id="delete-confirm"
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                autoComplete="off"
              />
            </div>
            {requestMutation.error && <p className="text-sm text-destructive">{requestMutation.error.message}</p>}
            <div className="flex gap-2">
              <Button type="submit" variant="destructive" size="sm" disabled={!canSubmit}>
                {requestMutation.isLoading ? "İşleniyor..." : `Silme isteği gönder`}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                Vazgeç
              </Button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
