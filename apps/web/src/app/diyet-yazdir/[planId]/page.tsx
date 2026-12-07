"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { PlanPrintView } from "@/components/diet-plans/PlanPrintView";

export default function PlanPrintPage({ params }: { params: { planId: string } }) {
  return (
    <RequireAuth>
      <PlanPrintView planId={params.planId} />
    </RequireAuth>
  );
}
