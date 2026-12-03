"use client";

import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  MessageCircle,
  NotebookPen,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { RequireRole } from "@/components/auth/RequireRole";
import { EmailVerificationBanner } from "@/components/auth/EmailVerificationBanner";
import { DeletionPendingBanner } from "@/components/account/DeletionPendingBanner";
import { DashboardNav } from "@/components/layout/DashboardNav";

const NAV_ITEMS = [
  { href: "/danisan/panel", label: "Panelim", icon: LayoutDashboard },
  { href: "/danisan/plan", label: "Diyetlerim", icon: ClipboardList },
  { href: "/danisan/gunluk", label: "Günlüğüm", icon: NotebookPen },
  { href: "/danisan/ilerleme", label: "İlerleme", icon: TrendingUp },
  { href: "/danisan/randevular", label: "Randevularım", icon: CalendarDays },
  { href: "/danisan/mesajlar", label: "Mesajlar", icon: MessageCircle },
  { href: "/danisan/profil", label: "Profilim", icon: UserRound },
] as const;

export default function DanisanLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="CLIENT">
      <div>
        <DashboardNav items={NAV_ITEMS} />
        <EmailVerificationBanner />
        <DeletionPendingBanner />
        {children}
      </div>
    </RequireRole>
  );
}
