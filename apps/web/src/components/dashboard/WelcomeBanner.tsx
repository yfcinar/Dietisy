import { Leaf } from "lucide-react";

interface WelcomeBannerProps {
  name: string;
  message: React.ReactNode;
  actions?: React.ReactNode;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "İyi geceler";
  if (hour < 12) return "Günaydın";
  if (hour < 18) return "İyi günler";
  return "İyi akşamlar";
}

// Panellerin üstündeki koyu karşılama bandı: selamlama, durum özeti ve birincil eylemler.
export function WelcomeBanner({ name, message, actions }: WelcomeBannerProps) {
  return (
    <section className="relative isolate mb-8 overflow-hidden rounded-[2rem] bg-forest p-6 text-forest-foreground sm:p-10">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 -z-10 h-72 w-72 rounded-full bg-lime/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 h-64 w-64 rounded-full bg-primary/40 blur-3xl" />
      <Leaf aria-hidden className="pointer-events-none absolute -bottom-8 right-6 -z-10 h-44 w-44 rotate-12 text-white/5" />
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-lime">{greeting()}</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{name}</h1>
          <p className="mt-3 max-w-xl text-base text-forest-foreground/75 sm:text-lg">{message}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </section>
  );
}
