"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Droplets, Search, Send, ShieldCheck, Sparkles, Stethoscope, User } from "lucide-react";
import { useAuthStore } from "@/lib/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PhoneMockup } from "./PhoneMockup";

const PANEL_HREFS: Record<string, string> = {
  CLIENT: "/danisan/panel",
  DIETITIAN: "/diyetisyen/panel",
  ADMIN: "/admin/diyetisyenler",
};

const AUDIENCES = [
  {
    key: "client",
    icon: User,
    cta: "Danışan olarak başla",
    href: "/kayit?rol=danisan",
    className: "bg-forest text-forest-foreground shadow-lg shadow-forest/25 hover:bg-forest/90",
  },
  {
    key: "dietitian",
    icon: Stethoscope,
    cta: "Diyetisyen olarak katıl",
    href: "/kayit?rol=diyetisyen",
    className: "border border-forest/25 bg-white/70 text-foreground backdrop-blur hover:bg-white",
  },
] as const;

// Ana sayfa karşılaması: ekranın tamamına yayılan (kenardan kenara, ekran yüksekliğinde) hero.
// Giriş yapmamış ziyaretçiye "Danışanım / Diyetisyenim" seçimi, giriş yapmışa "Panele git" gösterilir.
export function LandingHero() {
  const router = useRouter();
  const { status, user } = useAuthStore();
  const [query, setQuery] = useState("");
  const pending = status === "idle" || status === "loading";
  const loggedIn = status === "authenticated" && user;

  return (
    // -mt-8: <main> üst boşluğunu iptal eder; ml-[calc(50%-50vw)] + w-screen: kapsayıcıdan çıkıp ekranın tamamına yayılır.
    <section className="relative isolate -mt-8 ml-[calc(50%-50vw)] flex min-h-[calc(100svh-4rem)] w-screen items-center overflow-hidden bg-gradient-to-br from-[#e6efdc] via-[#f1f5ea] to-[#dfeacf]">
      {/* arka plan katmanları */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-32 top-10 h-[28rem] w-[28rem] rounded-full bg-lime/30 blur-3xl" />
        <div className="absolute -bottom-40 right-0 h-[34rem] w-[34rem] rounded-full bg-primary/20 blur-3xl" />
        <svg
          viewBox="0 0 1440 400"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 h-72 w-full text-primary/10"
          fill="none"
          stroke="currentColor"
          strokeWidth="38"
          strokeLinecap="round"
        >
          <path d="M-20 300 C 200 120, 360 120, 420 260 S 640 380, 760 240 S 1000 80, 1180 230 S 1360 330, 1480 200" />
        </svg>
        <div className="absolute inset-0 bg-[radial-gradient(hsl(var(--primary)/0.08)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(70%_70%_at_50%_40%,black,transparent)]" />
        {/* alt kenarda sayfa zeminine yumuşak geçiş */}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-background" />
      </div>

      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-14 sm:py-20 lg:grid-cols-[1.15fr_0.85fr] lg:gap-6">
        {/* Sol: başlık ve eylemler */}
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-forest/15 bg-white/70 px-4 py-1.5 text-sm font-semibold text-primary backdrop-blur">
            <Sparkles className="h-4 w-4" />
            Onaylı diyetisyenler · Kişiye özel planlar
          </span>

          <h1 className="mt-6 font-display text-[3rem] font-extrabold leading-[0.96] tracking-tight text-foreground sm:text-7xl lg:text-[5.75rem]">
            Beslenme
            <br />
            yolculuğun
            <br />
            <span className="font-serif text-[1.1em] font-normal italic text-primary">tek platformda</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-foreground/75 sm:text-xl">
            Doğru diyetisyeni bul, sana özel planını al, her günü takip et. Diyetisyenler için de danışan yönetiminden diyet
            yazmaya her şey bir arada.
          </p>

          {pending && <Skeleton className="mt-8 h-14 w-80 rounded-full" />}

          {loggedIn && (
            <div className="mt-8 space-y-3">
              <p className="font-display text-xl font-bold text-foreground">Hoş geldin, {user.firstName}</p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-14 rounded-full bg-forest px-7 text-base text-forest-foreground hover:bg-forest/90">
                  <Link href={PANEL_HREFS[user.role] ?? "/"}>
                    Panele git <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-14 rounded-full border-forest/25 bg-white/70 px-7 text-base backdrop-blur hover:bg-white">
                  <Link href="/diyetisyenler">Diyetisyenleri keşfet</Link>
                </Button>
              </div>
            </div>
          )}

          {!pending && !loggedIn && (
            <div className="mt-8 space-y-4">
              <div className="flex flex-wrap gap-3">
                {AUDIENCES.map((audience) => (
                  <Button
                    key={audience.key}
                    asChild
                    size="lg"
                    data-testid={`audience-${audience.key}`}
                    className={`h-14 rounded-full px-7 text-base ${audience.className}`}
                  >
                    <Link href={audience.href}>
                      <audience.icon className="mr-2 h-4 w-4" />
                      {audience.cta}
                      <ArrowUpRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                ))}
              </div>
              <p className="text-sm text-foreground/70">
                Zaten hesabın var mı?{" "}
                <Link href="/giris" className="font-semibold text-primary underline-offset-4 hover:underline">
                  Giriş yap
                </Link>
              </p>
            </div>
          )}

          {!pending && (
            <form
              className="mt-8 flex max-w-lg items-center gap-1 rounded-full border border-forest/10 bg-white p-1.5 shadow-lg shadow-forest/10"
              onSubmit={(event) => {
                event.preventDefault();
                router.push(query.trim() ? `/diyetisyenler?q=${encodeURIComponent(query.trim())}` : "/diyetisyenler");
              }}
            >
              <Search className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Sana uygun diyetisyeni bul: isim veya uzmanlık"
                className="h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
                aria-label="Diyetisyen ara"
              />
              <Button type="submit" className="h-11 rounded-full bg-primary px-6">
                Ara
              </Button>
            </form>
          )}

          <p className="mt-6 flex items-center gap-2 text-sm text-foreground/60">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Ücretsiz danışan kaydı · Verin sana ait, istediğin an indir veya sil
          </p>
        </div>

        {/* Sağ: telefon ve yüzen kartlar */}
        <div className="relative mx-auto flex w-full max-w-sm justify-center lg:max-w-none">
          <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/60 blur-sm" />
          <PhoneMockup className="lg:scale-110" />

          <div
            aria-hidden
            className="absolute left-0 top-24 animate-float rounded-2xl border border-white/80 bg-white/90 p-3 shadow-xl shadow-forest/15 backdrop-blur lg:-left-6"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                <Droplets className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-foreground">Su hedefi</p>
                <p className="text-[11px] text-muted-foreground">1,4 / 2 litre</p>
              </div>
            </div>
          </div>

          <div
            aria-hidden
            className="absolute right-0 bottom-20 animate-float rounded-2xl border border-white/80 bg-white/90 p-3 shadow-xl shadow-forest/15 backdrop-blur [animation-delay:-3s] lg:-right-2"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Send className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-foreground">Yeni planın hazır</p>
                <p className="text-[11px] text-muted-foreground">Diyetisyenin gönderdi</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
