import { DietPlansService } from "./diet-plans.service";
import { DietPlanAccessDeniedError, DietPlanNotFoundError } from "./diet-plans.errors";
import type { PrismaService } from "../prisma/prisma.service";
import type { NotificationsService } from "../notifications/notifications.service";

const PLAN_ID = "6f0c2c1e-6f5e-4f3e-9d58-0a1b2c3d4e5f";

describe("DietPlansService.analyze", () => {
  let prisma: any;
  let accessLog: { record: jest.Mock };
  let service: DietPlansService;

  const plan = (overrides: Record<string, unknown> = {}) => ({
    id: PLAN_ID,
    clientId: "client-1",
    dietitianId: "dietitian-1",
    status: "ACTIVE",
    days: [],
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      dietPlan: { findUnique: jest.fn().mockResolvedValue(plan()) },
      dietitianProfile: { findUnique: jest.fn().mockResolvedValue({ id: "dietitian-1" }) },
      clientProfile: { findUnique: jest.fn() },
    };
    accessLog = { record: jest.fn().mockResolvedValue(undefined) };
    service = new DietPlansService(prisma as unknown as PrismaService, { create: jest.fn() } as unknown as NotificationsService, accessLog as never);
  });

  it("referansı danışanın profilinden (yaş ve cinsiyet) alır ve erişimi kaydeder", async () => {
    const birthYear = new Date().getFullYear() - 40;
    prisma.clientProfile.findUnique.mockResolvedValue({ gender: "MALE", birthDate: new Date(`${birthYear}-01-01`) });

    const result = await service.analyze("dyt-user", "DIETITIAN", { dietPlanId: PLAN_ID });

    expect(result.reference).toMatchObject({ gender: "MALE", ageYears: 40, source: "CLIENT" });
    expect(accessLog.record).toHaveBeenCalledWith({ userId: "dyt-user", role: "DIETITIAN" }, "client-1", "DIET_PLAN");
  });

  it("danışan profili yoksa ya da cinsiyet belirtilmemişse yetişkin kadın varsayılanını kullanır", async () => {
    prisma.clientProfile.findUnique.mockResolvedValue({ gender: "OTHER", birthDate: null });
    const result = await service.analyze("dyt-user", "DIETITIAN", { dietPlanId: PLAN_ID });
    expect(result.reference).toEqual({ gender: "FEMALE", ageYears: 30, source: "DEFAULT" });
  });

  it("girdi (cinsiyet/yaş) profilin önüne geçer; danışansız serbest planda profil sorgulanmaz", async () => {
    prisma.dietPlan.findUnique.mockResolvedValue(plan({ clientId: null }));
    const result = await service.analyze("dyt-user", "DIETITIAN", { dietPlanId: PLAN_ID, gender: "MALE", ageYears: 52 });
    expect(result.reference).toEqual({ gender: "MALE", ageYears: 52, source: "INPUT" });
    expect(prisma.clientProfile.findUnique).not.toHaveBeenCalled();
    expect(accessLog.record).not.toHaveBeenCalled();
  });

  it("başkasının planını analiz edemez; plan yoksa bulunamadı hatası verir", async () => {
    prisma.dietitianProfile.findUnique.mockResolvedValue({ id: "baska" });
    await expect(service.analyze("dyt-user", "DIETITIAN", { dietPlanId: PLAN_ID })).rejects.toBeInstanceOf(DietPlanAccessDeniedError);
    prisma.dietPlan.findUnique.mockResolvedValue(null);
    await expect(service.analyze("dyt-user", "DIETITIAN", { dietPlanId: PLAN_ID })).rejects.toBeInstanceOf(DietPlanNotFoundError);
  });

  it("danışan gönderilmemiş taslak planın analizini göremez", async () => {
    prisma.dietPlan.findUnique.mockResolvedValue(plan({ status: "DRAFT" }));
    prisma.clientProfile.findUnique.mockResolvedValue({ id: "client-1" });
    await expect(service.analyze("client-user", "CLIENT", { dietPlanId: PLAN_ID })).rejects.toBeInstanceOf(DietPlanNotFoundError);
  });
});
