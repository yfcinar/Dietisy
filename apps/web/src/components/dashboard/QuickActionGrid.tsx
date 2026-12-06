import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";

export interface QuickAction {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
}

// Panellerdeki "Hızlı erişim" kartları: tek tıkla en sık kullanılan sayfalar.
export function QuickActionGrid({ title = "Hızlı erişim", actions }: { title?: string; actions: QuickAction[] }) {
  return (
    <section>
      <h2 className="mb-3 font-display text-2xl font-extrabold text-foreground">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {actions.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="group flex items-center gap-4 rounded-3xl border border-forest/10 bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md hover:shadow-primary/10"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sage text-primary transition-colors group-hover:bg-forest group-hover:text-lime">
              <action.icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-foreground">{action.title}</span>
              <span className="block truncate text-sm text-muted-foreground">{action.description}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </div>
    </section>
  );
}
