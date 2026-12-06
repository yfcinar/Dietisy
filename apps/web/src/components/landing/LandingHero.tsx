"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Search, ShieldCheck, Stethoscope, User } from "lucide-react";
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
    label: "Danışanım",
    cta: "Danışan olarak başla",
    href: "/kayit?rol=danisan",
    className: "bg-forest text-forest-foreground hover:bg-forest/90",
  },
  {
    key: "dietitian",
    icon: Stethoscope,
    label: "Diyetisyenim",
    cta: "Diyetisyen olarak katıl",
    href: "/kayit?rol=diyetisyen",
    className: "border border-forest/25 bg-white/70 text-foreground hover:bg-white",
  },
] as const;

// Ana sayfa karşılaması: dev başlık, pastel panel ve panelin üstüne taşan telefon maketi.
// Giriş yapmamış ziyaretçiye "Danışanım / Diyetisyenim" seçimi, giriş yapmışa "Panele git" gösterilir.
export function LandingHero() {
  const router = useRouter();
  const { status, user } = useAuthStore();
  const [query, setQuery] = useState("");
  const pending = status === "idle" || status === "loading";
  const loggedIn = status === "authenticated" && user;

  return (
    <section className="relative isolate rounded-[2rem] border bg-card p-5 shadow-sm sm:p-8 lg:p-12">
      <h1 className="max-w-3xl font-display text-[2.75rem] font-extrabold leading-[0.98] tracking-tight text-foreground sm:text-7xl lg:text-[5.25rem]">
        Beslenme
        <br />
        yolculuğun
        <br />
        <span className="font-serif text-[1.1em] font-normal italic text-primary">tek platformda</span>
      </h1>

      {/* Telefon: büyük ekranda sağ üstte, panelin üstüne taşar */}
      <PhoneMockup className="mx-auto mt-8 lg:absolute lg:right-12 lg:top-10 lg:z-10 lg:mx-0 lg:mt-0 lg:rotate-[3deg]" />

      <div className="relative mt-8 overflow-hidden rounded-[1.75rem] bg-sage p-6 sm:p-9 lg:mt-10 lg:pr-[22rem]">
        <svg
          aria-hidden
          viewBox="0 0 600 200"
          className="pointer-events-none absolute -bottom-6 -left-6 h-44 w-[34rem] text-primary/10"
          fill="none"
          stroke="currentColor"
          strokeWidth="26"
          strokeLinecap="round"
        >
          <path d="M10 150 C 90 20, 160 20, 150 110 S 230 190, 300 100 S 420 40, 590 120" />
        </svg>

        <div className="relative max-w-md">
          <p className="text-lg leading-relaxed text-foreground/85">
            Doğru diyetisyeni bul, sana özel planını al, her günü takip et. Diyetisyenler için de danışan yönetiminden diyet
            yazmaya her şey bir arada.
          </p>

          {pending && <Skeleton className="mt-6 h-12 w-72 rounded-full" />}

          {loggedIn && (
            <div className="mt-6 space-y-3">
              <p className="font-display text-xl font-bold text-foreground">Hoş geldin, {user.firstName}</p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-12 rounded-full bg-forest px-6 text-forest-foreground hover:bg-forest/90">
                  <Link href={PANEL_HREFS[user.role] ?? "/"}>
                    Panele git <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 rounded-full border-forest/25 bg-white/70 px-6 hover:bg-white">
                  <Link href="/diyetisyenler">Diyetisyenleri keşfet</Link>
                </Button>
              </div>
            </div>
          )}

          {!pending && !loggedIn && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap gap-3">
                {AUDIENCES.map((audience) => (
                  <Button
                    key={audience.key}
                    asChild
                    size="lg"
                    data-testid={`audience-${audience.key}`}
                    className={`h-12 rounded-full px-6 ${audience.className}`}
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
              className="mt-8 flex max-w-md items-center gap-1 rounded-full bg-white p-1.5 shadow-sm"
              onSubmit={(event) => {
                event.preventDefault();
                router.push(query.trim() ? `/diyetisyenler?q=${encodeURIComponent(query.trim())}` : "/diyetisyenler");
              }}
            >
              <Search className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Diyetisyen ara: isim veya uzmanlık"
                className="h-10 border-0 bg-transparent shadow-none focus-visible:ring-0"
                aria-label="Diyetisyen ara"
              />
              <Button type="submit" className="h-10 rounded-full bg-primary px-5">
                Ara
              </Button>
            </form>
          )}

          <p className="mt-6 flex items-center gap-2 text-xs text-foreground/60">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Onaylı diyetisyenler · Ücretsiz danışan kaydı · Verin sana ait
          </p>
        </div>
      </div>
    </section>
  );
}
