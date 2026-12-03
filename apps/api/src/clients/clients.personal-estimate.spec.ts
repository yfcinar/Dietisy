import type { PrismaService } from "../prisma/prisma.service";
import { ClientsService } from "./clients.service";

const NOW = new Date("2026-12-03T12:00:00Z");

function profileRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "client-1",
    userId: "user-1",
    birthDate: new Date("1996-06-15"),
    gender: "FEMALE",
    heightCm: "165",
    activityLevel: "MODERATE",
    goal: "WEIGHT_LOSS",
    currentWeightKg: "72",
    targetWeightKg: "60",
    medicalNotes: null,
    ...overrides,
  };
}

describe("ClientsService.getPersonalEstimate", () => {
  let prisma: any;
  let service: ClientsService;

  beforeEach(() => {
    prisma = {
      clientProfile: { upsert: jest.fn().mockResolvedValue(profileRow()) },
      progressLog: { findFirst: jest.fn().mockResolvedValue(null) },
      dietPlan: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    service = new ClientsService(prisma as PrismaService);
  });

  it("ilerleme kaydı yoksa profildeki kiloyu kullanır", async () => {
    const result = await service.getPersonalEstimate("user-1", NOW);
    expect(result.ready).toBe(true);
    expect(result.inputs).toMatchObject({ weightKg: 72, weightSource: "PROFILE", weightDate: null });
  });

  it("en son kilo ölçümünü profildeki kilonun önüne koyar", async () => {
    prisma.progressLog.findFirst.mockResolvedValue({ weightKg: "68.5", logDate: new Date("2026-11-30") });
    const result = await service.getPersonalEstimate("user-1", NOW);
    expect(result.inputs).toMatchObject({ weightKg: 68.5, weightSource: "PROGRESS_LOG", weightDate: "2026-11-30" });
    expect(prisma.progressLog.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { clientId: "client-1", weightKg: { not: null } },
        orderBy: [{ logDate: "desc" }, { createdAt: "desc" }],
      }),
    );
  });

  it("aktif planın kalori hedefini ayrıca döner", async () => {
    prisma.dietPlan.findFirst.mockResolvedValue({ targetCalories: 1600 });
    const result = await service.getPersonalEstimate("user-1", NOW);
    expect(result.dietitianPlanCalories).toBe(1600);
    expect(prisma.dietPlan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ clientId: "client-1", status: "ACTIVE" }) }),
    );
  });

  it("boş/yalnızca boşluk içeren sağlık notunu not saymaz, dolu notu sayar", async () => {
    prisma.clientProfile.upsert.mockResolvedValue(profileRow({ medicalNotes: "   " }));
    expect((await service.getPersonalEstimate("user-1", NOW)).warnings.join(" ")).not.toMatch(/sağlık notu/);
    prisma.clientProfile.upsert.mockResolvedValue(profileRow({ medicalNotes: "Tip 2 diyabet" }));
    expect((await service.getPersonalEstimate("user-1", NOW)).warnings.join(" ")).toMatch(/sağlık notu/);
  });

  it("profil boşsa eksik alanları bildirir (hata vermez)", async () => {
    prisma.clientProfile.upsert.mockResolvedValue(
      profileRow({ birthDate: null, heightCm: null, currentWeightKg: null, gender: null, activityLevel: null, goal: null }),
    );
    const result = await service.getPersonalEstimate("user-1", NOW);
    expect(result.ready).toBe(false);
    expect(result.missing).toEqual(["birthDate", "heightCm", "weightKg"]);
  });
});
