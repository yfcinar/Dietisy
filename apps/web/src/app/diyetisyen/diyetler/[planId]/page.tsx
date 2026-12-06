"use client";

import { FilePenLine } from "lucide-react";
import { useParams } from "next/navigation";
import { DietPlanBuilder } from "@/components/diet-plans/DietPlanBuilder";
import { PageHeader } from "@/components/layout/PageHeader";

// Tek bir planı (serbest veya danışana bağlı) tablo düzeninde düzenleme sayfası.
export default function DietPlanEditPage() {
  const params = useParams<{ planId: string }>();
  return (
    <div>
      <PageHeader icon={FilePenLine} title="Diyet Planı" description="Tabloda miktarları doğrudan düzenle; toplamlar anında güncellenir." />
      <DietPlanBuilder planId={params.planId} />
    </div>
  );
}
