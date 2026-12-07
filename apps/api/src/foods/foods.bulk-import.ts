import type { FoodBulkRawRow } from "@dietisy/shared";

// Toplu besin içe aktarma: tek bir ham CSV satırını doğrular ve sayılara çevirir. Saf fonksiyondur (test edilebilir).

export interface ParsedBulkFood {
  name: string;
  nameEn: string | null;
  category: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  servingDescription: string | null;
  servingGramWeight: number | null;
}

export type BulkRowParse =
  | { ok: true; value: ParsedBulkFood; warnings: string[] }
  | { ok: false; errors: string[] };

// "12,5" → 12.5; "1.234,5" → 1234.5 (Türkçe); "12.5" → 12.5. Boş → null, çözülemeyen → NaN.
export function parseDecimal(text: string | undefined): number | null {
  const raw = (text ?? "").trim().replace(/\s/g, "");
  if (!raw) return null;
  let normalized = raw;
  if (raw.includes(",") && raw.includes(".")) normalized = raw.replace(/\./g, "").replace(",", ".");
  else if (raw.includes(",")) normalized = raw.replace(",", ".");
  return /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : Number.NaN;
}

const clean = (text: string | undefined): string => (text ?? "").trim();

export function parseBulkFoodRow(raw: FoodBulkRawRow): BulkRowParse {
  const errors: string[] = [];
  const warnings: string[] = [];

  const name = clean(raw.name);
  const category = clean(raw.category);
  if (!name) errors.push("Besin adı boş");
  else if (name.length > 200) errors.push("Besin adı 200 karakteri aşıyor");
  if (!category) errors.push("Kategori boş");
  else if (category.length > 100) errors.push("Kategori 100 karakteri aşıyor");

  const numeric = (field: string, label: string, required: boolean): number | null => {
    const value = parseDecimal(raw[field]);
    if (value === null) {
      if (required) errors.push(`${label} boş`);
      return null;
    }
    if (Number.isNaN(value)) {
      errors.push(`${label} sayı değil ("${clean(raw[field])}")`);
      return null;
    }
    return value;
  };

  const calories = numeric("calories", "kcal", true);
  const protein = numeric("protein", "Protein", true);
  const carbs = numeric("carbs", "Karbonhidrat", true);
  const fat = numeric("fat", "Yağ", true);
  const fiber = numeric("fiber", "Lif", false);
  const sugar = numeric("sugar", "Şeker", false);
  const servingGramWeight = numeric("servingGramWeight", "Porsiyon gramı", false);

  // 100 g başına fiziksel olarak imkânsız değerler hatadır (yanlış sütun, yanlış birim vb. yakalanır).
  if (calories !== null && calories > 900) errors.push("kcal 100 g için 900'ü aşamaz");
  for (const [label, value] of [["Protein", protein], ["Karbonhidrat", carbs], ["Yağ", fat], ["Lif", fiber], ["Şeker", sugar]] as const) {
    if (value !== null && value > 100) errors.push(`${label} 100 g için 100 g'ı aşamaz`);
  }
  if (protein !== null && carbs !== null && fat !== null && protein + carbs + fat > 100.5) {
    errors.push("Protein + karbonhidrat + yağ 100 g'ı aşıyor");
  }
  if (servingGramWeight !== null && servingGramWeight <= 0) errors.push("Porsiyon gramı sıfırdan büyük olmalı");

  if (errors.length > 0 || calories === null || protein === null || carbs === null || fat === null) {
    return { ok: false, errors };
  }

  // Atwater katsayılarıyla kalori ile makroların uyumu: büyük sapma uyarı (hata değil), çünkü alkol/lif/su farkı olabilir.
  const estimated = protein * 4 + carbs * 4 + fat * 9;
  if (calories >= 20 && Math.abs(calories - estimated) / calories > 0.35) {
    warnings.push(`kcal (${calories}) ile makrolardan hesaplanan değer (≈${Math.round(estimated)}) uyumsuz görünüyor`);
  }

  return {
    ok: true,
    warnings,
    value: {
      name,
      nameEn: clean(raw.nameEn) || null,
      category,
      calories,
      protein,
      carbs,
      fat,
      fiber,
      sugar,
      servingDescription: clean(raw.servingDescription) || null,
      servingGramWeight,
    },
  };
}
