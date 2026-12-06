import type { ReferenceIntake as ReferenceIntakeRow } from "@dietisy/db";
import type { ReferenceIntake } from "@dietisy/shared";

export function toReferenceIntake(row: ReferenceIntakeRow): ReferenceIntake {
  return {
    id: row.id,
    nutrient: row.nutrient,
    unit: row.unit,
    ageMinYears: row.ageMinYears,
    ageMaxYears: row.ageMaxYears,
    sex: row.sex,
    lifeStage: row.lifeStage,
    value: Number(row.value),
    sourceLabel: row.sourceLabel,
    isVerifiedSource: row.isVerifiedSource,
    notes: row.notes,
  };
}
