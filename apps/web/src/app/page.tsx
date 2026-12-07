import Link from "next/link";
import {
  ArrowUpRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Droplets,
  FilePenLine,
  Flame,
  Mail,
  MessageCircle,
  Users,
} from "lucide-react";
import { DietitianMock } from "@/components/landing/DietitianMock";
import { PanelRedirect } from "@/components/auth/PanelRedirect";
import { BmrCalculator } from "@/components/calculator/BmrCalculator";
import { LandingHero } from "@/components/landing/LandingHero";
import { Button } from "@/components/ui/button";

const CHIPS = [
  "Onaylı diyetisyenler",
  "Günlük öğün ve su takibi",
  "Kişiye özel diyet planı",
  "Online ve yüz yüze görüşme",
  "2.500+ besin",
  "Verin sana ait",
];

const STEPS = [
  { title: "Kayıt ol", description: "Danışan veya diyetisyen olarak ücretsiz hesap aç." },
  { title: "Diyetisyenini seç", description: "Uzmanlığa ve hedefine göre keşfet, bir paket satın al." },
  { title: "Her günü takip et", description: "Planını, öğünlerini, suyunu ve ilerlemeni tek yerde yönet." },
];

const DIETITIAN_POINTS = [
  "Danışanlarının günlük takibini ve uyum yüzdesini anlık gör",
  "Diyet yaz, şablon olarak kaydet, tek tıkla danışana gönder",
  "Seans haklı paketler sat; randevu ve mesajlaşmayı yönet",
  "Girdiğin her değer danışanın onayıyla ve izlenebilir şekilde işlenir",
];

// Vurgulu başlık: dik kalın sözcük + italik serif sözcük
function Heading({ children, accent, className }: { children: React.ReactNode; accent: string; className?: string }) {
  return (
    <h2 className={`font-display text-display-lg font-extrabold ${className ?? ""}`}>
      {children} <span className="accent-serif">{accent}</span>
    </h2>
  );
}

export default function LandingPage() {
  return (
    <div className="flex flex-col gap-24 py-2 sm:gap-28">
      <PanelRedirect />
      <LandingHero />

      {/* Güven şeridi */}
      <section aria-label="Öne çıkanlar">
        <ul className="flex flex-wrap justify-center gap-2.5">
          {CHIPS.map((chip) => (
            <li
              key={chip}
              className="flex items-center gap-2 rounded-full border border-forest/15 bg-card px-4 py-2 text-sm font-medium text-foreground shadow-sm"
            >
              <CheckCircle2 className="h-4 w-4 text-primary" />
              {chip}
            </li>
          ))}
        </ul>
      </section>

      {/* Kalori hesaplayıcı: giriş gerektirmez, arama trafiği ve kayıt için kapı */}
      <section id="kalori-hesapla" aria-labelledby="kalori-baslik" className="scroll-mt-24">
        <div className="mb-8 max-w-2xl">
          <p className="mb-3 eyebrow text-primary">Ücretsiz araç</p>
          <h2 id="kalori-baslik" className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground">
            Bazal metabolizmanı <span className="accent-serif text-primary">beş formülle</span> hesapla
          </h2>
          <p className="mt-4 text-lg text-foreground/70">
            Yaşın, boyun, kilon ve aktivite düzeyin yeter. WHO, Harris-Benedict, Schofield ve Mifflin denklemleriyle günlük
            kalori ihtiyacını, BKİ'ni ve ideal kilonu aynı anda gör. Kayıt gerekmez.
          </p>
        </div>
        <BmrCalculator />
      </section>

      {/* Danışanlar için: bento */}
      <section>
        <div className="mb-10 max-w-2xl">
          <p className="mb-3 eyebrow text-primary">Danışanlar için</p>
          <Heading accent="seninle" className="text-foreground">
            Her gün
          </Heading>
          <p className="mt-4 text-lg text-foreground/70">
            Diyetin telefonunda, diyetisyenin ise bir mesaj uzaklığında. Neyi ne kadar yediğini işaretle, ilerlemeni gör.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3 md:grid-rows-2">
          <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-forest p-7 text-forest-foreground md:col-span-2">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-lime/20 blur-3xl"
            />
            <ClipboardList className="h-7 w-7 text-lime" />
            <div className="mt-16">
              <p className="font-display text-6xl font-extrabold tracking-tight sm:text-7xl">
                2.500<span className="text-lime">+</span>
              </p>
              <p className="mt-2 max-w-sm text-lg text-forest-foreground/80">
                besinlik veritabanı: diyetisyenin plana ekler, sen miktarına kadar görürsün.
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-sage p-7">
            <Droplets className="h-7 w-7 text-primary" />
            <h3 className="mt-10 font-display text-2xl font-bold">Öğün ve su takibi</h3>
            <p className="mt-2 text-foreground/75">Yedim / yemedim işaretle, suyunu ekle. Diyetisyenin anında görür.</p>
          </div>

          <div className="rounded-3xl bg-lime p-7 text-forest">
            <Flame className="h-7 w-7" />
            <h3 className="mt-10 font-display text-2xl font-bold">Sana özel hedefler</h3>
            <p className="mt-2 text-forest/80">
              Boyuna, kilona ve hedefine göre kalori ve makro tahminin; hangi adımın ne kadar güvenilir olduğuyla birlikte.
            </p>
          </div>

          <div className="rounded-3xl border border-forest/10 bg-card p-7 shadow-sm md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="max-w-md">
                <MessageCircle className="h-7 w-7 text-primary" />
                <h3 className="mt-8 font-display text-2xl font-bold">Diyetisyeninle tek yerde</h3>
                <p className="mt-2 text-foreground/75">
                  Planın, mesajların, randevuların ve ölçümlerin aynı hesapta. Diyetisyenini değiştirsen bile verin sende kalır.
                </p>
              </div>
              <Button asChild size="lg" className="h-12 rounded-full bg-forest px-6 text-forest-foreground hover:bg-forest/90">
                <Link href="/kayit?rol=danisan">
                  Danışan olarak başla <ArrowUpRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Diyetisyenler için: koyu bant */}
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-forest p-6 text-forest-foreground sm:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-20 bottom-0 -z-10 h-80 w-80 rounded-full bg-primary/40 blur-3xl"
        />
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="mb-3 eyebrow text-lime">Diyetisyenler için</p>
            <Heading accent="tek panelde">Danışanların</Heading>
            <p className="mt-4 max-w-lg text-lg text-forest-foreground/75">
              Defterden, tablodan ve mesaj gruplarından kurtul. Takip, diyet yazma, paket ve randevu bir arada.
            </p>
            <ul className="mt-8 space-y-3">
              {DIETITIAN_POINTS.map((point) => (
                <li key={point} className="flex gap-3 text-forest-foreground/90">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-lime" />
                  {point}
                </li>
              ))}
            </ul>
            <Button asChild size="lg" className="mt-10 h-12 rounded-full bg-lime px-6 font-bold text-forest hover:bg-lime/90">
              <Link href="/kayit?rol=diyetisyen">
                Diyetisyen olarak katıl <ArrowUpRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="flex justify-center lg:justify-end">
            <DietitianMock />
          </div>
        </div>
      </section>

      {/* Nasıl çalışır */}
      <section>
        <div className="mb-12 text-center">
          <Heading accent="çalışır?">Nasıl</Heading>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <div key={step.title} className="rounded-3xl border border-forest/10 bg-card p-7 shadow-sm">
              <span className="font-display text-7xl font-extrabold leading-none text-primary/15">{index + 1}</span>
              <h3 className="mt-6 font-display text-2xl font-bold">{step.title}</h3>
              <p className="mt-2 text-foreground/70">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* İletişim */}
      <section className="grid items-center gap-6 rounded-[2rem] border border-forest/10 bg-card p-6 shadow-sm sm:grid-cols-[1fr_auto] sm:p-10">
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-forest text-lime">
            <Mail className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-display-md font-extrabold">
              Aklında soru mu var? <span className="accent-serif text-primary">Bize yaz.</span>
            </h2>
            <p className="mt-2 max-w-xl text-foreground/70">
              Platform, diyetisyen başvurusu veya verinle ilgili her konuda iletişim formundan bize ulaşabilirsin.
            </p>
          </div>
        </div>
        <Button asChild size="lg" variant="outline" className="h-12 rounded-full border-forest/25 px-7">
          <Link href="/iletisim">
            İletişime geç <ArrowUpRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </section>

      {/* Kapanış */}
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-sage px-6 py-16 text-center sm:py-24">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_50%_0%,hsl(0_0%_100%/0.5),transparent)]" />
        <h2 className="mx-auto max-w-3xl font-display text-display-xl font-extrabold text-foreground">
          Hazır mısın? <span className="accent-serif text-primary">Bugün başla.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-md text-lg text-foreground/70">
          Kayıt ücretsiz. Danışan olarak diyetisyenini bul ya da diyetisyen olarak danışanlarını yönetmeye başla.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="h-12 rounded-full bg-forest px-7 text-forest-foreground hover:bg-forest/90">
            <Link href="/kayit?rol=danisan">
              <Users className="mr-2 h-4 w-4" />
              Danışan olarak başla
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 rounded-full border-forest/25 bg-white/70 px-7 hover:bg-white">
            <Link href="/kayit?rol=diyetisyen">
              <FilePenLine className="mr-2 h-4 w-4" />
              Diyetisyen olarak katıl
            </Link>
          </Button>
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-foreground/60">
          <CalendarCheck className="h-4 w-4 text-primary" />
          Online veya yüz yüze görüşme seçenekleri
        </p>
      </section>
    </div>
  );
}
