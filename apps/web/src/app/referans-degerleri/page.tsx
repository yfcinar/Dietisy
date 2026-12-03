"use client";

import { useAuthStore } from "@/lib/auth-store";
import { PersonalEstimateView } from "@/components/reference/PersonalEstimateView";
import { ReferenceTable } from "@/components/reference/ReferenceTable";
import { Skeleton } from "@/components/ui/skeleton";

// Danışan kendi profiline göre tahmini değerleri görür; diğer roller ve ziyaretçiler genel tabloyu.
export default function ReferansDegerleriPage() {
  const { status, user } = useAuthStore();

  // Oturum durumu belli olana kadar bekle: tablo görünüp sonra kişisel görünüme zıplamasın.
  if (status === "idle" || status === "loading") {
    return <Skeleton className="h-64 rounded-lg" />;
  }
  if (status === "authenticated" && user?.role === "CLIENT") {
    return <PersonalEstimateView />;
  }
  return <ReferenceTable />;
}
