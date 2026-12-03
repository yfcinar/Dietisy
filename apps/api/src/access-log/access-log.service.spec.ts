import type { PrismaService } from "../prisma/prisma.service";
import { ACCESS_LOG_DEDUPE_MS, AccessLogService } from "./access-log.service";

const NOW = new Date("2026-12-10T10:00:00Z");
const actor = { userId: "dyt-user", role: "DIETITIAN" as const };

describe("AccessLogService", () => {
  let prisma: any;
  let service: AccessLogService;

  beforeEach(() => {
    prisma = {
      dataAccessLog: { findFirst: jest.fn(), create: jest.fn(), findMany: jest.fn(), deleteMany: jest.fn() },
      clientProfile: { findUnique: jest.fn() },
      user: { findMany: jest.fn() },
    };
    service = new AccessLogService(prisma as PrismaService);
  });

  describe("record", () => {
    it("yeni erişimi yazar", async () => {
      prisma.dataAccessLog.findFirst.mockResolvedValue(null);
      await service.record(actor, "client-1", "TRACKING", NOW);
      expect(prisma.dataAccessLog.create).toHaveBeenCalledWith({
        data: { actorUserId: "dyt-user", actorRole: "DIETITIAN", subjectClientId: "client-1", resource: "TRACKING", createdAt: NOW },
      });
    });

    it("10 dakika içindeki tekrarı yazmaz ve bakışı doğru pencereyle arar", async () => {
      prisma.dataAccessLog.findFirst.mockResolvedValue({ id: "x" });
      await service.record(actor, "client-1", "TRACKING", NOW);
      expect(prisma.dataAccessLog.create).not.toHaveBeenCalled();
      expect(prisma.dataAccessLog.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ createdAt: { gte: new Date(NOW.getTime() - ACCESS_LOG_DEDUPE_MS) } }),
        }),
      );
    });

    it("log yazılamazsa hata fırlatmaz (asıl okuma engellenmez)", async () => {
      prisma.dataAccessLog.findFirst.mockRejectedValue(new Error("db down"));
      await expect(service.record(actor, "client-1", "PROGRESS", NOW)).resolves.toBeUndefined();
    });
  });

  describe("listForClientUser", () => {
    it("yalnızca kendi danışan kayıtlarını, aktör adlarıyla döner; yönetici adı gizlenir", async () => {
      prisma.clientProfile.findUnique.mockResolvedValue({ id: "client-1" });
      prisma.dataAccessLog.findMany.mockResolvedValue([
        { id: "l1", actorUserId: "dyt-user", actorRole: "DIETITIAN", resource: "TRACKING", createdAt: NOW },
        { id: "l2", actorUserId: "adm", actorRole: "ADMIN", resource: "DIET_PLAN", createdAt: NOW },
        { id: "l3", actorUserId: "gone", actorRole: "DIETITIAN", resource: "PROGRESS", createdAt: NOW },
      ]);
      prisma.user.findMany.mockResolvedValue([
        { id: "dyt-user", firstName: "Ayşe", lastName: "Yılmaz" },
        { id: "adm", firstName: "Gizli", lastName: "Admin" },
      ]);

      const result = await service.listForClientUser("client-user");

      expect(prisma.dataAccessLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { subjectClientId: "client-1" }, take: 100 }),
      );
      expect(result.map((r) => r.actorName)).toEqual(["Ayşe Yılmaz", "Yönetici", "Silinmiş Kullanıcı"]);
    });

    it("danışan profili yoksa boş liste döner", async () => {
      prisma.clientProfile.findUnique.mockResolvedValue(null);
      expect(await service.listForClientUser("x")).toEqual([]);
      expect(prisma.dataAccessLog.findMany).not.toHaveBeenCalled();
    });
  });

  describe("purgeExpired", () => {
    it("2 yıldan eski kayıtları siler", async () => {
      prisma.dataAccessLog.deleteMany.mockResolvedValue({ count: 3 });
      const count = await service.purgeExpired(NOW);
      expect(count).toBe(3);
      expect(prisma.dataAccessLog.deleteMany).toHaveBeenCalledWith({
        where: { createdAt: { lt: new Date("2024-12-10T10:00:00Z") } },
      });
    });
  });
});
