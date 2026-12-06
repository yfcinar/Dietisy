"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DashboardNavItem {
  href: string;
  label: string;
  icon?: LucideIcon;
}

// Panel içi menü: kaydırılabilir hap şeklinde sekmeler; aktif sayfa dolu yeşil.
export function DashboardNav({ items }: { items: readonly DashboardNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Panel menüsü"
      className="mb-6 flex gap-1 overflow-x-auto rounded-full border border-forest/10 bg-card p-1.5 text-sm shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {items.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 font-medium transition-colors",
              isActive
                ? "bg-forest text-forest-foreground shadow-md shadow-forest/25"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {item.icon && <item.icon className="h-4 w-4" />}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
