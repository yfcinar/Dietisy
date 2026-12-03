import { rm } from "node:fs/promises";
import { resolve, sep } from "node:path";

// apps/api/uploads — uploads.controller.ts ile aynı kök.
export const UPLOAD_ROOT = resolve(__dirname, "../../uploads");

// "/uploads/progress/abc.jpg" gibi göreli URL'yi disk yoluna çevirir; kök dışına çıkan
// (../ içeren) veya /uploads/ ile başlamayan değerler null döner (yol atlatma koruması).
export function resolveUploadPath(url: string, root: string = UPLOAD_ROOT): string | null {
  if (!url.startsWith("/uploads/")) {
    return null;
  }
  const relative = url.slice("/uploads/".length);
  const target = resolve(root, relative);
  return target.startsWith(root + sep) ? target : null;
}

// Yüklenmiş dosyaları siler. Dosya yoksa sorun değildir; hata fırlatmaz, silinemeyenlerin
// URL'lerini döner (çağıran loglar). Veritabanı işleminden SONRA çağrılmalıdır.
export async function deleteUploadedFiles(urls: Array<string | null | undefined>, root: string = UPLOAD_ROOT): Promise<string[]> {
  const failed: string[] = [];
  for (const url of urls) {
    if (!url) continue;
    const target = resolveUploadPath(url, root);
    if (!target) {
      failed.push(url);
      continue;
    }
    try {
      await rm(target, { force: true });
    } catch {
      failed.push(url);
    }
  }
  return failed;
}
