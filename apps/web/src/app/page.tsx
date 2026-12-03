import Link from "next/link";
import {
  CalendarCheck,
  ClipboardList,
  Droplets,
  FileText,
  LineChart,
  MessageCircle,
  ShieldCheck,
  Users,
} from "lucide-react";
import { LandingHero } from "@/components/landing/LandingHero";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CLIENT_FEATURES = [
  {
    icon: ClipboardList,
    title: "Kişiselleştirilmiş diyet planları",
    description: "Diyetisyenin sana özel öğün planı yazar; planın “Diyetlerim” sayfana düşer.",
  },
  {
    icon: Droplets,
    title: "Günlük öğün ve su takibi",
    description: "Yedim / yemedim işaretle, su ekle. Diyetisyenin girdiğin her değeri görür ve yorum bırakır.",
  },
  {
    icon: LineChart,
    title: "Sana özel tahmini değerler",
    description: "Boy, kilo ve hedefine göre kalori, makro ve su tahminini; hangi adımın ne kadar güvenilir olduğuyla birlikte gör.",
  },
];

const DIETITIAN_FEATURES = [
  {
    icon: Users,
    title: "Danışan takibi",
    description: "Danışanlarının günlük kayıtlarını, uyum yüzdesini ve ölçüm geçmişini tek ekranda izle.",
  },
  {
    icon: FileText,
    title: "Hızlı diyet yazma",
    description: "Sık kullandığın besinler, gün kopyalama ve şablonlarla planı dakikalar içinde hazırla, tek tıkla gönder.",
  },
  {
    icon: CalendarCheck,
    title: "Paket, randevu ve mesaj",
    description: "Seans haklı paketler sat, randevuları ve mesajlaşmayı aynı panelden yönet.",
  },
];

const STEPS = [
  { title: "Kayıt ol", description: "Danışan veya diyetisyen olarak ücretsiz hesap oluştur." },
  { title: "Diyetisyen seç", description: "Uzmanlık alanına göre diyetisyenleri keşfet, bir paket satın al." },
  { title: "Planını takip et", description: "Diyet planını, randevularını ve ilerlemeni tek yerden yönet." },
];

const TRUST = [
  "Onay sürecinden geçen diyetisyenler",
  "Ücretsiz danışan kaydı",
  "Sağlık verin açık rızanla işlenir; istediğin an indir veya sil",
];

function FeatureGrid({ title, items }: { title: string; items: typeof CLIENT_FEATURES }) {
  return (
    <div>
      <h3 className="mb-4 text-lg font-semibold text-foreground">{title}</h3>
      <div className="grid gap-4">
        {items.map((feature) => (
          <Card
            key={feature.title}
            className="group border-border/60 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/5"
          >
            <CardHeader className="flex-row items-center gap-3 space-y-0 pb-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <feature.icon className="h-5 w-5" />
              </div>
              <CardTitle className="text-base">{feature.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{feature.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="flex flex-col gap-20 py-4">
      <LandingHero />

      {/* Güven şeridi */}
      <section aria-label="Güven">
        <ul className="grid gap-3 sm:grid-cols-3">
          {TRUST.map((item) => (
            <li key={item} className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm text-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              {item}
            </li>
          ))}
        </ul>
      </section>

      {/* İki kitle için özellikler */}
      <section>
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">Herkes için tek platform</h2>
          <p className="mt-2 text-sm text-muted-foreground">Danışanlar ve diyetisyenler aynı veriyle, aynı yerde buluşur.</p>
        </div>
        <div className="grid gap-8 md:grid-cols-2">
          <FeatureGrid title="Danışanlar için" items={CLIENT_FEATURES} />
          <FeatureGrid title="Diyetisyenler için" items={DIETITIAN_FEATURES} />
        </div>
      </section>

      {/* Nasıl çalışır */}
      <section>
        <div className="mb-12 text-center">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">Nasıl çalışır?</h2>
          <p className="mt-2 text-sm text-muted-foreground">Üç adımda platforma katıl.</p>
        </div>
        <div className="relative grid gap-10 sm:grid-cols-3">
          <div
            aria-hidden
            className="absolute top-7 hidden h-px w-full bg-gradient-to-r from-transparent via-border to-transparent sm:block"
          />
          {STEPS.map((step, index) => (
            <div key={step.title} className="relative flex flex-col items-center gap-3 text-center">
              <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground shadow-lg shadow-primary/25 ring-4 ring-background">
                {index + 1}
              </div>
              <p className="font-semibold text-foreground">{step.title}</p>
              <p className="max-w-[16rem] text-sm text-muted-foreground">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Kapanış çağrısı: iki yol */}
      <section className="relative isolate -mx-4 overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary/80 px-6 py-16 text-center text-primary-foreground shadow-xl shadow-primary/20 sm:mx-0">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_20%_0%,hsl(0_0%_100%/0.15),transparent)]"
        />
        <div className="mx-auto flex max-w-lg flex-col items-center gap-4">
          <h2 className="text-2xl font-semibold sm:text-3xl">Hemen ücretsiz başla</h2>
          <p className="text-sm text-primary-foreground/85">
            Danışan olarak diyetisyenini bul ya da diyetisyen olarak danışanlarını yönetmeye başla.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" variant="secondary" className="shadow-lg">
              <Link href="/kayit?rol=danisan">Danışan olarak başla</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link href="/kayit?rol=diyetisyen">Diyetisyen olarak katıl</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
