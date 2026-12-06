"use client";

import {
  CalendarDays,
  ChefHat,
  FilePenLine,
  LayoutDashboard,
  MessageCircle,
  Newspaper,
  Package,
  Receipt,
  UserRound,
  Users,
} from "lucide-react";
import { RequireRole } from "@/components/auth/RequireRole";
import { EmailVerificationBanner } from "@/components/auth/EmailVerificationBanner";
import { DeletionPendingBanner } from "@/components/account/DeletionPendingBanner";
import { DashboardNav } from "@/components/layout/DashboardNav";

const NAV_ITEMS = [
  { href: "/diyetisyen/panel", label: "Panelim", icon: LayoutDashboard },
  { href: "/diyetisyen/diyetler", label: "Diyet Yaz", icon: FilePenLine },
  { href: "/diyetisyen/danisanlar", label: "Danışanlarım", icon: Users },
  { href: "/diyetisyen/randevular", label: "Randevularım", icon: CalendarDays },
  { href: "/diyetisyen/mesajlar", label: "Mesajlar", icon: MessageCircle },
  { href: "/diyetisyen/tarifler", label: "Tariflerim", icon: ChefHat },
  { href: "/diyetisyen/paketler", label: "Paketlerim", icon: Package },
  { href: "/diyetisyen/siparisler", label: "Siparişlerim", icon: Receipt },
  { href: "/diyetisyen/icerik", label: "Makalelerim", icon: Newspaper },
  { href: "/diyetisyen/profil", label: "Profilim", icon: UserRound },
] as const;

export default function DiyetisyenLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="DIETITIAN">
      <div>
        <DashboardNav items={NAV_ITEMS} />
        <EmailVerificationBanner />
        <DeletionPendingBanner />
        {children}
      </div>
    </RequireRole>
  );
}
