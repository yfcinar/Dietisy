"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, Calculator, Leaf, LogIn, LogOut, Mail, Rss, UserPlus, Users, type LucideIcon } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";
import { resolveAvatarUrl } from "@/components/profile/AvatarUploader";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { NotificationBell } from "./NotificationBell";

const ROLE_LABELS: Record<string, string> = {
  CLIENT: "Danışan",
  DIETITIAN: "Diyetisyen",
  ADMIN: "Yönetici",
};

const PROFILE_HREFS: Record<string, string> = {
  CLIENT: "/danisan/profil",
  DIETITIAN: "/diyetisyen/profil",
  ADMIN: "/admin/profil",
};

const PANEL_HREFS: Record<string, string> = {
  CLIENT: "/danisan/panel",
  DIETITIAN: "/diyetisyen/panel",
  ADMIN: "/admin/diyetisyenler",
};

interface NavLink {
  href: string;
  label: string;
  icon: LucideIcon;
  authOnly?: boolean;
}

const LINKS: NavLink[] = [
  { href: "/akis", label: "Akış", icon: Rss, authOnly: true },
  { href: "/diyetisyenler", label: "Diyetisyenler", icon: Users },
  { href: "/makaleler", label: "Makaleler", icon: BookOpen },
  { href: "/referans-degerleri", label: "Referans Değerleri", icon: Calculator },
  { href: "/iletisim", label: "İletişim", icon: Mail },
];

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user, clearSession } = useAuthStore();
  const logoutMutation = trpc.auth.logout.useMutation();

  async function handleLogout() {
    await logoutMutation.mutateAsync();
    clearSession();
    router.push("/");
  }

  const authenticated = status === "authenticated" && user;
  const avatarUrl = user ? resolveAvatarUrl(user.avatarUrl) : null;

  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href={authenticated ? (PANEL_HREFS[user.role] ?? "/") : "/"} className="flex shrink-0 items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-lime shadow-md shadow-forest/25">
            <Leaf className="h-5 w-5" />
          </span>
          <span className="whitespace-nowrap font-display text-lg font-extrabold tracking-tight text-foreground">Fit Sihirbaz</span>
        </Link>

        <div className="flex items-center gap-1 text-sm">
          {LINKS.filter((link) => !link.authOnly || authenticated).map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-label={link.label}
                title={link.label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 font-medium transition-colors",
                  // Telefonda yalnızca "Diyetisyenler" kalır; diğerleri altbilgide
                  link.href === "/diyetisyenler" ? "flex" : "hidden sm:flex",
                  active
                    ? "bg-sage text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <link.icon className="h-4 w-4" />
                {/* Dar ekranda yalnızca ikon: menü taşmasın */}
                <span className={cn("hidden xl:inline", active && "lg:inline")}>{link.label}</span>
              </Link>
            );
          })}

          {authenticated ? (
            <div className="ml-2 flex items-center gap-2 border-l pl-3">
              <NotificationBell />
              <Link
                href={PROFILE_HREFS[user.role] ?? "/"}
                className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-foreground/80 hover:bg-muted hover:text-foreground"
              >
                <Avatar className="h-8 w-8">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                  <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                    {user.firstName?.[0]?.toUpperCase() ?? "?"}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden flex-col leading-tight md:flex">
                  <span className="text-sm font-medium">{user.firstName}</span>
                  <span className="text-xs text-muted-foreground">{ROLE_LABELS[user.role] ?? user.role}</span>
                </span>
              </Link>
              <Button variant="outline" size="sm" onClick={handleLogout} aria-label="Çıkış yap">
                <LogOut className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Çıkış Yap</span>
              </Button>
            </div>
          ) : (
            <div className="ml-2 flex items-center gap-2 border-l pl-3">
              <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                <Link href="/giris">
                  <LogIn className="mr-1.5 h-4 w-4" />
                  Giriş Yap
                </Link>
              </Button>
              <Button asChild size="sm" className="shadow-md shadow-primary/20">
                <Link href="/kayit">
                  <UserPlus className="mr-1.5 h-4 w-4" />
                  Üye Ol
                </Link>
              </Button>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
