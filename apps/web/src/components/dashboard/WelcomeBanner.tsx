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

// Panellerin üstündeki karşılama bandı: selamlama, durum özeti ve birincil eylemler.
export function WelcomeBanner({ name, message, actions }: WelcomeBannerProps) {
  return (
    <section className="relative isolate mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-6 text-primary-foreground shadow-xl shadow-primary/20 sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_85%_0%,hsl(0_0%_100%/0.18),transparent)]"
      />
      <Leaf aria-hidden className="pointer-events-none absolute -bottom-6 right-4 -z-10 h-40 w-40 rotate-12 text-white/10" />
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="text-sm font-medium text-primary-foreground/80">{greeting()}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{name}</h1>
          <p className="mt-2 max-w-xl text-sm text-primary-foreground/90 sm:text-base">{message}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </section>
  );
}
