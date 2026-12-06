import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface StatTileProps {
  icon: LucideIcon;
  label: string;
  // Büyük gösterilen değer; yükleniyorsa isLoading ile iskelet çizilir.
  value: React.ReactNode;
  hint?: React.ReactNode;
  href?: string;
  isLoading?: boolean;
  tone?: "default" | "success" | "warning";
}

const TONES = {
  default: "bg-sage text-primary",
  success: "bg-lime text-forest",
  warning: "bg-warning/15 text-warning-foreground",
};

// Panellerdeki özet kutusu: ikon, etiket, büyük değer, ipucu ve isteğe bağlı bağlantı.
export function StatTile({ icon: Icon, label, value, hint, href, isLoading, tone = "default" }: StatTileProps) {
  const body = (
    <div
      className={cn(
        "group flex h-full flex-col gap-3 rounded-3xl border border-forest/10 bg-card p-6 shadow-sm transition-all",
        href && "hover:-translate-y-0.5 hover:shadow-md hover:shadow-primary/10",
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", TONES[tone])}>
          <Icon className="h-5 w-5" />
        </span>
        {href && <ArrowUpRight className="h-4 w-4 text-muted-foreground/60 transition-colors group-hover:text-primary" />}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        {isLoading ? (
          <Skeleton className="mt-2 h-7 w-24" />
        ) : (
          <p className="mt-1 font-display text-3xl font-extrabold leading-tight text-foreground">{value}</p>
        )}
        {hint && !isLoading && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}
