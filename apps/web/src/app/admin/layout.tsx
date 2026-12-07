"use client";

import { Apple, BadgeCheck, Calculator, Database, Library, Mail, Newspaper, UserRound, Users } from "lucide-react";
import { RequireRole } from "@/components/auth/RequireRole";
import { DashboardNav } from "@/components/layout/DashboardNav";

const NAV_ITEMS = [
  { href: "/admin/diyetisyenler", label: "Diyetisyenler", icon: BadgeCheck },
  { href: "/admin/veri", label: "Veri Merkezi", icon: Database },
  { href: "/admin/besinler", label: "Besinler", icon: Apple },
  { href: "/admin/kaynaklar", label: "Besin Kaynakçası", icon: Library },
  { href: "/admin/kullanicilar", label: "Kullanıcılar", icon: Users },
  { href: "/admin/icerik", label: "Makale Yönetimi", icon: Newspaper },
  { href: "/admin/referans-degerleri", label: "Referans Değerleri", icon: Calculator },
  { href: "/admin/iletisim", label: "İletişim", icon: Mail },
  { href: "/admin/profil", label: "Profilim", icon: UserRound },
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="ADMIN">
      <div>
        <DashboardNav items={NAV_ITEMS} />
        {children}
      </div>
    </RequireRole>
  );
}
