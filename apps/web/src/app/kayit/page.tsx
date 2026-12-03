import { Suspense } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default function RegisterPage() {
  return (
    <AuthShell
      title="Kayıt Ol"
      description="Danışan veya diyetisyen olarak ücretsiz hesap oluştur."
      footer={
        <>
          Zaten hesabın var mı?{" "}
          <Link href="/giris" className="font-medium text-primary hover:underline">
            Giriş yap
          </Link>
        </>
      }
    >
      {/* useSearchParams (rol=...) için Suspense gerekir */}
      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
