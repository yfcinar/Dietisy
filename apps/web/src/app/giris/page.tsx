import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthShell
      title="Giriş Yap"
      description="Hesabına giriş yap ve devam et."
      footer={
        <>
          Hesabın yok mu?{" "}
          <Link href="/kayit" className="font-medium text-primary hover:underline">
            Kayıt ol
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
