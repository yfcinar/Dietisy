import type { PrismaService } from "../prisma/prisma.service";
import type { NotificationsService } from "../notifications/notifications.service";
import { ProgressService } from "../progress/progress.service";
import { TrackingService } from "../tracking/tracking.service";
import { DietPlansService } from "../diet-plans/diet-plans.service";
import type { AccessLogService } from "./access-log.service";

// Diyetisyenin danışan sağlık verisine okuması KVKK erişim kaydına yazılır; danışanın kendi
// verisine bakması yazılmaz.
describe("erişim kaydı bağlantıları", () => {
  let record: jest.Mock;
  let accessLog: AccessLogService;
  const notifications = { create: jest.fn() } as unknown as NotificationsService;

  beforeEach(() => {
    record = jest.fn().mockResolvedValue(undefined);
    accessLog = { record } as unknown as AccessLogService;
  });

  describe("ProgressService.list", () => {
    function build() {
      const prisma = {
        clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: "client-1" }) },
        dietitianProfile: { findUnique: jest.fn().mockResolvedValue({ id: "dyt-1" }) },
        clientDietitianLink: { findFirst: jest.fn().mockResolvedValue({ id: "link" }) },
        progressLog: { findMany: jest.fn().mockResolvedValue([]) },
      };
      return { prisma, service: new ProgressService(prisma as unknown as PrismaService, accessLog) };
    }

    it("diyetisyen bakınca PROGRESS kaydı düşer", async () => {
      const { service } = build();
      await service.list("dyt-user", "DIETITIAN", "client-1");
      expect(record).toHaveBeenCalledWith({ userId: "dyt-user", role: "DIETITIAN" }, "client-1", "PROGRESS");
    });

    it("danışan kendi verisine bakınca kayıt düşmez", async () => {
      const { service } = build();
      await service.list("client-user", "CLIENT");
      expect(record).not.toHaveBeenCalled();
    });

    it("bağlantısı olmayan diyetisyen reddedilir ve kayıt düşmez", async () => {
      const { prisma, service } = build();
      prisma.clientDietitianLink.findFirst.mockResolvedValue(null);
      await expect(service.list("dyt-user", "DIETITIAN", "client-1")).rejects.toThrow();
      expect(record).not.toHaveBeenCalled();
    });
  });

  describe("TrackingService", () => {
    function build() {
      const prisma = {
        clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: "client-1", userId: "client-user" }) },
        dietitianProfile: { findUnique: jest.fn().mockResolvedValue({ id: "dyt-1" }) },
        clientDietitianLink: { findFirst: jest.fn().mockResolvedValue({ id: "link" }) },
        dietPlan: { findMany: jest.fn().mockResolvedValue([]) },
        foodLogEntry: { findMany: jest.fn().mockResolvedValue([]) },
        waterLog: { findMany: jest.fn().mockResolvedValue([]) },
        dayComment: {
          findMany: jest.fn().mockResolvedValue([]),
          create: jest.fn().mockResolvedValue({
            id: "c1",
            logDate: new Date("2026-12-10"),
            body: "Güzel",
            createdAt: new Date(),
            dietitian: { user: { firstName: "Ayşe", lastName: "Yılmaz" } },
          }),
        },
      };
      return { prisma, service: new TrackingService(prisma as unknown as PrismaService, notifications, accessLog) };
    }

    it("diyetisyen günü açınca TRACKING, yorum yazınca DAY_COMMENT kaydı düşer", async () => {
      const { service } = build();
      await service.getDay("dyt-user", "DIETITIAN", { clientId: "client-1", date: "2026-12-10" });
      expect(record).toHaveBeenCalledWith({ userId: "dyt-user", role: "DIETITIAN" }, "client-1", "TRACKING");

      await service.addComment("dyt-user", { clientId: "client-1", logDate: "2026-12-10", body: "Güzel" });
      expect(record).toHaveBeenCalledWith({ userId: "dyt-user", role: "DIETITIAN" }, "client-1", "DAY_COMMENT");
    });

    it("danışan kendi gününü açınca kayıt düşmez", async () => {
      const { service } = build();
      await service.getDay("client-user", "CLIENT", { date: "2026-12-10" });
      expect(record).not.toHaveBeenCalled();
    });
  });

  describe("DietPlansService", () => {
    const plan = {
      id: "plan-1",
      clientId: "client-1",
      dietitianId: "dyt-1",
      title: "P",
      startDate: new Date("2026-12-01"),
      endDate: null,
      targetCalories: null,
      targetProteinG: null,
      targetCarbsG: null,
      targetFatG: null,
      status: "ACTIVE",
      days: [],
    };

    function build() {
      const prisma = {
        dietPlan: { findUnique: jest.fn().mockResolvedValue(plan), findMany: jest.fn().mockResolvedValue([]) },
        dietitianProfile: { findUnique: jest.fn().mockResolvedValue({ id: "dyt-1" }) },
        clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: "client-1" }) },
      };
      return { service: new DietPlansService(prisma as unknown as PrismaService, notifications, accessLog) };
    }

    it("diyetisyen planı açınca ve listeleyince DIET_PLAN kaydı düşer", async () => {
      const { service } = build();
      await service.getById("dyt-user", "DIETITIAN", "plan-1");
      expect(record).toHaveBeenCalledWith({ userId: "dyt-user", role: "DIETITIAN" }, "client-1", "DIET_PLAN");

      record.mockClear();
      await service.list("dyt-user", "DIETITIAN", "client-1");
      expect(record).toHaveBeenCalledWith({ userId: "dyt-user", role: "DIETITIAN" }, "client-1", "DIET_PLAN");
    });

    it("danışan kendi planını açınca kayıt düşmez", async () => {
      const { service } = build();
      await service.getById("client-user", "CLIENT", "plan-1");
      expect(record).not.toHaveBeenCalled();
    });
  });
});
