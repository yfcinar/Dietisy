import Link from "next/link";
import { Leaf, ShieldCheck } from "lucide-react";

const PRODUCT_LINKS = [
  { href: "/diyetisyenler", label: "Diyetisyenler" },
  { href: "/makaleler", label: "Makaleler" },
  { href: "/referans-degerleri", label: "Referans Değerleri" },
];

const ACCOUNT_LINKS = [
  { href: "/giris", label: "Giriş Yap" },
  { href: "/kayit?rol=danisan", label: "Danışan Olarak Kayıt" },
  { href: "/kayit?rol=diyetisyen", label: "Diyetisyen Olarak Katıl" },
];

const LEGAL_LINKS = [
  { href: "/kvkk-aydinlatma", label: "KVKK Aydınlatma Metni" },
  { href: "/kullanim-kosullari", label: "Kullanım Koşulları" },
];

function LinkColumn({ title, links }: { title: string; links: Array<{ href: string; label: string }> }) {
  return (
    <div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-muted-foreground transition-colors hover:text-primary">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t bg-gradient-to-b from-muted/30 to-muted/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
              <Leaf className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-foreground">Fit Sihirbaz</span>
          </Link>
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">
            Diyetisyenlerin danışanlarını yönettiği, danışanların diyet planlarını ve ilerlemesini takip ettiği beslenme
            platformu.
          </p>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Sağlık verin açık rızanla işlenir; indirebilir veya silebilirsin.
          </p>
        </div>
        <LinkColumn title="Ürün" links={PRODUCT_LINKS} />
        <LinkColumn title="Hesap" links={ACCOUNT_LINKS} />
        <LinkColumn title="Yasal" links={LEGAL_LINKS} />
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-4 text-center text-xs text-muted-foreground">
          © {year} Fit Sihirbaz. Tüm hakları saklıdır.
        </p>
      </div>
    </footer>
  );
}
