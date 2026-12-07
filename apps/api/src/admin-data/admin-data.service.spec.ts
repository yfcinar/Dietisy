import { AdminDataListInputSchema } from "@dietisy/shared";
import { AdminDataService } from "./admin-data.service";
import { DATASETS } from "./admin-data.datasets";
import type { PrismaService } from "../prisma/prisma.service";

const userRow = (overrides: Record<string, unknown> = {}) => ({
  id: "u1",
  email: "ayse@example.com",
  firstName: "Ayşe",
  lastName: "Yılmaz",
  role: "CLIENT",
  isActive: true,
  isEmailVerified: true,
  createdAt: new Date("2026-12-01T09:30:00Z"),
  deletionScheduledFor: null,
  ...overrides,
});

describe("AdminDataService", () => {
  let prisma: any;
  let service: AdminDataService;

  beforeEach(() => {
    prisma = {
      user: { findMany: jest.fn().mockResolvedValue([userRow()]), count: jest.fn().mockResolvedValue(1) },
      adminAuditLog: { create: jest.fn().mockResolvedValue({}) },
      // $transaction dizi alır ve sonuçları sırayla döner
      $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    service = new AdminDataService(prisma as PrismaService);
  });

  it("tüm veri kümelerinin sütun anahtarları benzersizdir ve sıralanabilir sütun vardır", () => {
    for (const dataset of DATASETS) {
      const keys = dataset.columns.map((c) => c.key);
      expect(new Set(keys).size).toBe(keys.length);
      expect(dataset.columns.some((c) => c.sortable)).toBe(true);
    }
  });

  it("sağlık verisi sütunları hiçbir veri kümesinde yer almaz (KVKK)", () => {
    const forbidden = /weight|kilo|medical|tıbbi|ölçüm|mesaj|message|allerg|alerji|diyet planı/i;
    for (const dataset of DATASETS) {
      for (const column of dataset.columns) {
        expect(`${column.key} ${column.label}`).not.toMatch(forbidden);
      }
    }
  });

  it("listeyi sayfalayıp biçimlendirir ve sıralama anahtarını yalnızca izinli sütunlardan alır", async () => {
    const input = AdminDataListInputSchema.parse({ dataset: "users", sortKey: "name", sortDir: "asc", page: 2, pageSize: 10 });
    const page = await service.list("admin-1", input);

    expect(page.total).toBe(1);
    expect(page.rows[0]).toMatchObject({ name: "Ayşe Yılmaz", email: "ayse@example.com", role: "CLIENT", createdAt: "2026-12-01 12:30" });
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10, orderBy: [{ firstName: "asc" }, { lastName: "asc" }] }),
    );

    // bilinmeyen sıralama anahtarı sessizce varsayılana düşer (SQL/alan enjeksiyonu yok)
    await service.list("admin-1", AdminDataListInputSchema.parse({ dataset: "users", sortKey: "passwordHash" }));
    expect(prisma.user.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ orderBy: { createdAt: "desc" } }));
  });

  it("arama metni ad, soyad ve e-postada aranır", async () => {
    await service.list("admin-1", AdminDataListInputSchema.parse({ dataset: "users", query: "ayşe" }));
    const where = prisma.user.findMany.mock.calls[0][0].where;
    expect(where.OR).toHaveLength(3);
  });

  it("kişisel veri içeren kümenin yalnızca ilk sayfası denetim kaydına yazılır", async () => {
    await service.list("admin-1", AdminDataListInputSchema.parse({ dataset: "users", page: 1 }));
    expect(prisma.adminAuditLog.create).toHaveBeenCalledTimes(1);
    expect(prisma.adminAuditLog.create.mock.calls[0][0].data).toMatchObject({ adminUserId: "admin-1", action: "DATA_VIEW", dataset: "users" });

    await service.list("admin-1", AdminDataListInputSchema.parse({ dataset: "users", page: 2 }));
    expect(prisma.adminAuditLog.create).toHaveBeenCalledTimes(1);
  });

  it("CSV: BOM, noktalı virgül, tırnak kaçırma ve formül enjeksiyonu koruması", async () => {
    prisma.user.findMany.mockResolvedValue([userRow({ firstName: '=HYPERLINK("x")', lastName: 'Ba;rış "B"' })]);
    const result = await service.exportCsv("admin-1", { dataset: "users", sortDir: "desc" });

    expect(result.csv.startsWith("﻿")).toBe(true);
    expect(result.csv).toContain("Ad Soyad;E-posta;Rol");
    expect(result.csv).toContain(`"'=HYPERLINK(""x"") Ba;rış ""B"""`);
    expect(result.rowCount).toBe(1);
    expect(result.truncated).toBe(false);
    expect(result.filename).toMatch(/^dietisy-users-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(prisma.adminAuditLog.create.mock.calls.at(-1)[0].data).toMatchObject({ action: "DATA_EXPORT", dataset: "users", rowCount: 1 });
  });

  it("dışa aktarmada satır sınırı aşılırsa truncated işaretlenir", async () => {
    prisma.user.count.mockResolvedValue(25000);
    const result = await service.exportCsv("admin-1", { dataset: "users", sortDir: "desc" });
    expect(result.truncated).toBe(true);
  });
});
