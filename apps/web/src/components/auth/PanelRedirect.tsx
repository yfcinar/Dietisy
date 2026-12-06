"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { PANEL_HREFS } from "@/lib/panel-routes";

// Ana sayfa ziyaretçiler içindir: oturumu açık kullanıcı doğrudan kendi paneline geçer.
// Oturum, sayfa açılırken refresh cookie ile sessizce geri yüklenir (SessionBootstrap).
export function PanelRedirect() {
  const router = useRouter();
  const { status, user } = useAuthStore();

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(PANEL_HREFS[user.role] ?? "/");
    }
  }, [status, user, router]);

  return null;
}
