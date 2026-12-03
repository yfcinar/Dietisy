"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Search, ShieldCheck, Sparkles, Stethoscope, User } from "lucide-react";
import { useAuthStore } from "@/lib/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const PANEL_HREFS: Record<string, string> = {
  CLIENT: "/danisan/panel",
  DIETITIAN: "/diyetisyen/panel",
  ADMIN: "/admin/diyetisyenler",
};

const AUDIENCES = [
  {
    key: "client",
    icon: User,
    title: "Danışanım",
    subtitle: "Bana uygun diyetisyeni bulmak istiyorum",
    points: [
      "Onaylı diyetisyenleri incele, sana uygun olanı seç",
      "Diyetini, öğünlerini ve suyunu her gün işaretle",
      "Boy, kilo ve hedefine göre kişisel kalori ve makro tahminlerini gör",
    ],
    cta: "Danışan olarak başla",
    href: "/kayit?rol=danisan",
  },
  {
    key: "dietitian",
    icon: Stethoscope,
    title: "Diyetisyenim",
    subtitle: "Danışanlarımı tek yerden yönetmek istiyorum",
    points: [
      "Danışanlarının günlük takibini ve ölçümlerini anlık gör",
      "Diyet yaz, şablon olarak kaydet, tek tıkla danışana gönder",
      "Paket sat, randevu ve mesajlaşmayı tek panelden yönet",
    ],
    cta: "Diyetisyen olarak katıl",
    href: "/kayit?rol=diyetisyen",
  },
] as const;

// Ziyaretçi (giriş yapmamış) için "Danışanım / Diyetisyenim" seçimli karşılama; giriş yapmış kullanıcıya
// panele dönüş kısayolu gösterilir. Oturum durumu belli olana kadar yer tutucu çizilir (içerik zıplamasın).
export function LandingHero() {
  const router = useRouter();
  const { status, user } = useAuthStore();
  const [query, setQuery] = useState("");
  const pending = status === "idle" || status === "loading";
  const loggedIn = status === "authenticated" && user;

  return (
    <section className="relative isolate overflow-hidden rounded-3xl border bg-gradient-to-b from-accent/60 via-accent/20 to-background px-4 py-14 sm:px-8 sm:py-20">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(50%_60%_at_50%_0%,hsl(var(--primary)/0.18),transparent)]"
      />
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Onaylı diyetisyenler · Kişiye özel planlar
        </span>
        <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-6xl">
          Beslenme yolculuğun <span className="text-primary">tek platformda</span>
        </h1>
        <p className="text-balance text-lg text-muted-foreground">
          Doğru diyetisyeni bul, sana özel planını al, her günü takip et. Diyetisyenler için de danışan yönetiminden diyet
          yazmaya her şey bir arada.
        </p>
      </div>

      {pending && <Skeleton className="mx-auto mt-10 h-56 max-w-4xl rounded-2xl" />}

      {loggedIn && (
        <div className="mx-auto mt-10 flex max-w-xl flex-col items-center gap-4 rounded-2xl border bg-background/80 p-6 text-center shadow-sm backdrop-blur">
          <p className="text-lg font-medium text-foreground">Hoş geldin, {user.firstName}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="shadow-lg shadow-primary/20">
              <Link href={PANEL_HREFS[user.role] ?? "/"}>
                Panele git <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-background">
              <Link href="/diyetisyenler">Diyetisyenleri keşfet</Link>
            </Button>
          </div>
        </div>
      )}

      {!pending && !loggedIn && (
        <>
          <div className="mx-auto mt-10 grid max-w-4xl gap-5 sm:grid-cols-2">
            {AUDIENCES.map((audience) => (
              <div
                key={audience.key}
                data-testid={`audience-${audience.key}`}
                className="group flex flex-col gap-4 rounded-2xl border bg-background/90 p-6 text-left shadow-sm backdrop-blur transition-all hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/10"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <audience.icon className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-xl font-semibold text-foreground">{audience.title}</p>
                    <p className="text-sm text-muted-foreground">{audience.subtitle}</p>
                  </div>
                </div>
                <ul className="space-y-2 text-sm text-foreground/90">
                  {audience.points.map((point) => (
                    <li key={point} className="flex gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild size="lg" className="mt-auto shadow-lg shadow-primary/20">
                  <Link href={audience.href}>
                    {audience.cta} <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            ))}
          </div>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            Zaten hesabın var mı?{" "}
            <Link href="/giris" className="font-medium text-primary hover:underline">
              Giriş yap
            </Link>
          </p>
        </>
      )}

      {/* Diyetisyen arama: ziyaretçi ve giriş yapmış herkes için */}
      {!pending && (
        <form
          className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-2xl border bg-background/90 p-3 shadow-sm backdrop-blur sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            router.push(query.trim() ? `/diyetisyenler?q=${encodeURIComponent(query.trim())}` : "/diyetisyenler");
          }}
        >
          <div className="flex flex-1 items-center gap-2 px-2">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Sana uygun diyetisyeni bul: isim veya uzmanlık (örn. sporcu beslenmesi)"
              className="border-0 shadow-none focus-visible:ring-0"
              aria-label="Diyetisyen ara"
            />
          </div>
          <Button type="submit">Ara</Button>
        </form>
      )}
    </section>
  );
}
