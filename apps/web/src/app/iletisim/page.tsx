import type { Metadata } from "next";
import { Clock, HelpCircle, Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/contact/ContactForm";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "İletişim",
  description: "Sorularınız, diyetisyen başvurunuz veya önerileriniz için bize yazın.",
};

// İletişim bilgileri ortam değişkenlerinden gelir; tanımlı olmayanlar hiç gösterilmez (uydurma bilgi yok).
const CONTACT_INFO = [
  { icon: Mail, label: "E-posta", value: process.env.NEXT_PUBLIC_CONTACT_EMAIL, href: process.env.NEXT_PUBLIC_CONTACT_EMAIL ? `mailto:${process.env.NEXT_PUBLIC_CONTACT_EMAIL}` : undefined },
  { icon: Phone, label: "Telefon", value: process.env.NEXT_PUBLIC_CONTACT_PHONE, href: process.env.NEXT_PUBLIC_CONTACT_PHONE ? `tel:${process.env.NEXT_PUBLIC_CONTACT_PHONE.replace(/\s/g, "")}` : undefined },
  { icon: MapPin, label: "Adres", value: process.env.NEXT_PUBLIC_CONTACT_ADDRESS, href: undefined },
  { icon: Clock, label: "Çalışma saatleri", value: process.env.NEXT_PUBLIC_CONTACT_HOURS, href: undefined },
].filter((item): item is typeof item & { value: string } => Boolean(item.value));

const FAQ_HINTS = [
  { title: "Diyetisyen misin?", text: "Konu olarak “Diyetisyen başvurusu / iş birliği” seç; kimlik ve lisans bilgilerin için seninle iletişime geçelim." },
  { title: "Verinle ilgili talebin mi var?", text: "Hesabını silmek veya verini indirmek için giriş yapıp Profilim sayfasını kullanabilirsin. Diğer KVKK talepleri için konuyu “Kişisel veri (KVKK) talebi” seç." },
];

export default function IletisimPage() {
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[2rem] bg-sage p-6 sm:p-12">
        <svg
          aria-hidden
          viewBox="0 0 600 200"
          className="pointer-events-none absolute -bottom-12 -right-10 h-56 w-[34rem] text-primary/10"
          fill="none"
          stroke="currentColor"
          strokeWidth="26"
          strokeLinecap="round"
        >
          <path d="M10 150 C 90 20, 160 20, 150 110 S 230 190, 300 100 S 420 40, 590 120" />
        </svg>
        <p className="relative mb-3 text-sm font-semibold uppercase tracking-wider text-primary">İletişim</p>
        <h1 className="relative font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl">
          Bize <span className="font-serif text-[1.1em] font-normal italic text-primary">ulaş</span>
        </h1>
        <p className="relative mt-4 max-w-xl text-lg text-foreground/75">
          Sorun, önerin ya da diyetisyen başvurun mu var? Aşağıdaki formu doldur; e-posta adresine dönüş yapalım.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <aside className="space-y-4 lg:col-span-2">
          {CONTACT_INFO.length > 0 && (
            <Card className="space-y-4 p-6">
              {CONTACT_INFO.map((item) => (
                <div key={item.label} className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sage text-primary">
                    <item.icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{item.label}</p>
                    {item.href ? (
                      <a href={item.href} className="break-words font-medium text-foreground hover:text-primary">
                        {item.value}
                      </a>
                    ) : (
                      <p className="whitespace-pre-line font-medium text-foreground">{item.value}</p>
                    )}
                  </div>
                </div>
              ))}
            </Card>
          )}

          {FAQ_HINTS.map((hint) => (
            <Card key={hint.title} className="border-0 bg-forest p-6 text-forest-foreground">
              <HelpCircle className="h-6 w-6 text-lime" />
              <p className="mt-3 font-display text-lg font-bold">{hint.title}</p>
              <p className="mt-1 text-sm text-forest-foreground/75">{hint.text}</p>
            </Card>
          ))}
        </aside>

        <div className="lg:col-span-3">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
