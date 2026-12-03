import { mkdtemp, mkdir, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deleteUploadedFiles, resolveUploadPath } from "./upload-files";

describe("upload-files", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "uploads-test-"));
    await mkdir(join(root, "progress"), { recursive: true });
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  describe("resolveUploadPath", () => {
    it("geçerli yüklemeyi disk yoluna çevirir", () => {
      expect(resolveUploadPath("/uploads/progress/a.jpg", root)).toBe(join(root, "progress", "a.jpg"));
    });

    it("kök dışına çıkan veya /uploads/ ile başlamayan yolları reddeder", () => {
      expect(resolveUploadPath("/uploads/../secret.txt", root)).toBeNull();
      expect(resolveUploadPath("/uploads/progress/../../x", root)).toBeNull();
      expect(resolveUploadPath("/etc/passwd", root)).toBeNull();
      expect(resolveUploadPath("https://evil.example/uploads/a.jpg", root)).toBeNull();
      expect(resolveUploadPath("/uploads/", root)).toBeNull();
    });
  });

  describe("deleteUploadedFiles", () => {
    it("dosyayı siler; olmayan dosya ve boş değerler hata değildir", async () => {
      const file = join(root, "progress", "a.jpg");
      await writeFile(file, "x");

      const failed = await deleteUploadedFiles(["/uploads/progress/a.jpg", "/uploads/progress/yok.jpg", null, undefined], root);

      expect(failed).toEqual([]);
      await expect(stat(file)).rejects.toThrow();
    });

    it("geçersiz yolu silmez, başarısız listesinde döner", async () => {
      const outside = join(root, "..", `outside-${Date.now()}.txt`);
      await writeFile(outside, "x");
      try {
        const failed = await deleteUploadedFiles(["/uploads/../" + outside.split(/[\\/]/).pop()], root);
        expect(failed).toHaveLength(1);
        await expect(stat(outside)).resolves.toBeDefined();
      } finally {
        await rm(outside, { force: true });
      }
    });
  });
});
