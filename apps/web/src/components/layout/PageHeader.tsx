import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  // Sağ üst köşe: birincil eylem butonları vb.
  actions?: React.ReactNode;
  className?: string;
}

// Tüm iç sayfaların ortak başlık bandı: pastel panel, koyu ikon karosu, dev başlık, açıklama ve eylemler.
export function PageHeader({ title, description, icon: Icon, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "relative mb-8 flex flex-wrap items-center justify-between gap-5 overflow-hidden rounded-3xl bg-sage p-6 sm:p-8",
        className,
      )}
    >
      <svg
        aria-hidden
        viewBox="0 0 600 200"
        className="pointer-events-none absolute -bottom-10 -right-10 h-44 w-[28rem] text-primary/10"
        fill="none"
        stroke="currentColor"
        strokeWidth="26"
        strokeLinecap="round"
      >
        <path d="M10 150 C 90 20, 160 20, 150 110 S 230 190, 300 100 S 420 40, 590 120" />
      </svg>
      <div className="relative flex items-center gap-4 sm:gap-5">
        {Icon && (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-forest text-lime shadow-lg shadow-forest/20">
            <Icon className="h-7 w-7" />
          </span>
        )}
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-foreground/70 sm:text-base">{description}</p>}
        </div>
      </div>
      {actions && <div className="relative flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
