"use client";

import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatLongDate } from "./account-ui";

// Hesap silme bekleme sürecindeyken her sayfada görünür; kullanıcı tek tıkla vazgeçebilir.
export function DeletionPendingBanner() {
  const scheduledFor = useAuthStore((state) => state.user?.deletionScheduledFor);
  const cancelMutation = trpc.account.cancelDeletion.useMutation({
    onSuccess: () => {
      useAuthStore.setState((state) => ({
        user: state.user ? { ...state.user, deletionScheduledFor: null } : state.user,
      }));
    },
  });

  if (!scheduledFor) {
    return null;
  }

  return (
    <Alert variant="destructive" className="mb-4">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
        <span>
          Hesabınız <strong>{formatLongDate(scheduledFor)}</strong> tarihinde kalıcı olarak silinecek. O güne kadar
          vazgeçebilirsiniz.
        </span>
        <Button type="button" variant="outline" size="sm" disabled={cancelMutation.isLoading} onClick={() => cancelMutation.mutate()}>
          {cancelMutation.isLoading ? "İptal ediliyor..." : "Silmeyi iptal et"}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
