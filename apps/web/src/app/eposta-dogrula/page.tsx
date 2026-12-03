import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { VerifyEmailStatus } from "@/components/auth/VerifyEmailStatus";

export default function VerifyEmailPage() {
  return (
    <AuthShell title="E-posta Doğrulama" description="E-posta adresin doğrulanıyor.">
      <Suspense fallback={<p className="text-muted-foreground">Yükleniyor...</p>}>
        <VerifyEmailStatus />
      </Suspense>
    </AuthShell>
  );
}
