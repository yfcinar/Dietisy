import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Şifremi Unuttum"
      description="E-posta adresini gir, sana bir sıfırlama bağlantısı gönderelim."
      footer={
        <>
          Şifreni hatırladın mı?{" "}
          <Link href="/giris" className="font-medium text-primary hover:underline">
            Giriş yap
          </Link>
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
