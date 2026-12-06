import Link from "next/link";
import { Leaf, ShieldCheck } from "lucide-react";

const PRODUCT_LINKS = [
  { href: "/diyetisyenler", label: "Diyetisyenler" },
  { href: "/makaleler", label: "Makaleler" },
  { href: "/referans-degerleri", label: "Referans Değerleri" },
  { href: "/iletisim", label: "İletişim" },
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
      <p className="text-sm font-semibold uppercase tracking-wider text-lime">{title}</p>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-forest-foreground/70 transition-colors hover:text-lime">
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
    <footer className="mt-20 bg-forest text-forest-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime text-forest">
              <Leaf className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight">Fit Sihirbaz</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm text-forest-foreground/70">
            Diyetisyenlerin danışanlarını yönettiği, danışanların diyet planlarını ve ilerlemesini takip ettiği beslenme
            platformu.
          </p>
          <p className="mt-5 flex items-center gap-2 text-xs text-forest-foreground/60">
            <ShieldCheck className="h-4 w-4 text-lime" />
            Sağlık verin açık rızanla işlenir; indirebilir veya silebilirsin.
          </p>
        </div>
        <LinkColumn title="Ürün" links={PRODUCT_LINKS} />
        <LinkColumn title="Hesap" links={ACCOUNT_LINKS} />
        <LinkColumn title="Yasal" links={LEGAL_LINKS} />
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-center text-xs text-forest-foreground/50">
          © {year} Fit Sihirbaz. Tüm hakları saklıdır.
        </p>
      </div>
    </footer>
  );
}
