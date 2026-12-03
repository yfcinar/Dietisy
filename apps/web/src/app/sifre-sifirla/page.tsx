import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Şifre Sıfırlama" description="Yeni şifreni belirle.">
      <Suspense fallback={<p className="text-muted-foreground">Yükleniyor...</p>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
