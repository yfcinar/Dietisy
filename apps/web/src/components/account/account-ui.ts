export function formatLongDate(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// Kullanıcının yazması gereken onay sözcüğü; Türkçe büyük harf kuralıyla karşılaştırılır (i → İ).
export const DELETE_CONFIRM_WORD = "SİL";

export function isDeleteConfirmed(input: string): boolean {
  return input.trim().toLocaleUpperCase("tr-TR") === DELETE_CONFIRM_WORD;
}

// JSON verisini tarayıcıda dosya olarak indirtir.
export function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
