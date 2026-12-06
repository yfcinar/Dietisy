import type { ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, Leaf } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const BENEFITS = [
  "Onay sürecinden geçen diyetisyenler",
  "Günlük öğün, su ve kilo takibi",
  "Sana özel kalori ve makro tahminleri",
  "Verini istediğin an indir veya sil",
];

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  // Formun altındaki bağlantı satırı, ör. "Hesabın yok mu? Kayıt ol"
  footer?: ReactNode;
}

// Giriş / kayıt / şifre sayfalarının ortak iskeleti: solda marka paneli, sağda form kartı.
export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="mx-auto grid max-w-5xl items-stretch gap-0 overflow-hidden rounded-3xl border bg-card shadow-xl shadow-primary/5 lg:grid-cols-2">
      <aside className="relative isolate hidden flex-col justify-between overflow-hidden bg-forest p-10 text-forest-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_80%_0%,hsl(var(--lime)/0.28),transparent)]"
        />
        <Leaf aria-hidden className="pointer-events-none absolute -bottom-10 -right-6 -z-10 h-72 w-72 rotate-12 text-white/10" />
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime text-forest">
            <Leaf className="h-5 w-5" />
          </span>
          <span className="font-display text-xl font-extrabold tracking-tight">Fit Sihirbaz</span>
        </Link>
        <div>
          <h2 className="font-display text-4xl font-extrabold leading-[1.02] tracking-tight">
            Beslenme yolculuğun <span className="font-serif text-[1.1em] font-normal italic text-lime">tek platformda</span>
          </h2>
          <p className="mt-3 max-w-sm text-sm text-forest-foreground/75">
            Diyetisyenler ve danışanlar aynı veriyle, aynı yerde buluşur.
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-lime" />
                {benefit}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-forest-foreground/60">© {new Date().getFullYear()} Fit Sihirbaz</p>
      </aside>

      <div className="flex flex-col justify-center p-6 sm:p-10">
        <Card className="border-0 bg-transparent shadow-none">
          <CardHeader className="px-0 pt-0">
            <CardTitle className="text-2xl font-bold tracking-tight">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className="px-0 pb-0">{children}</CardContent>
        </Card>
        {footer ? <p className="mt-6 text-sm text-muted-foreground">{footer}</p> : null}
      </div>
    </div>
  );
}
