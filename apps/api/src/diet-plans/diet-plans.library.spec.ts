import { DietPlansService } from "./diet-plans.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { NotificationsService } from "../notifications/notifications.service";
import {
  ClientNotLinkedError,
  DietPlanAccessDeniedError,
  DietPlanCompletedError,
  DietPlanHasNoClientError,
} from "./diet-plans.errors";

const planRow = (overrides: Record<string, unknown> = {}) => ({
  id: "plan-1",
  clientId: null,
  dietitianId: "dietitian-1",
  title: "Serbest plan",
  startDate: new Date("2026-12-01"),
  endDate: null,
  targetCalories: 1800,
  targetProteinG: null,
  targetCarbsG: null,
  targetFatG: null,
  status: "DRAFT",
  ...overrides,
});

describe("DietPlansService — danışansız serbest plan (kütüphane)", () => {
  let prisma: {
    dietitianProfile: { findUnique: jest.Mock };
    clientDietitianLink: { findFirst: jest.Mock };
    dietPlan: { create: jest.Mock; findMany: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    dietPlanDay: { create: jest.Mock };
    dietPlanMeal: { create: jest.Mock };
    dietPlanMealItem: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: DietPlansService;

  beforeEach(() => {
    prisma = {
      dietitianProfile: { findUnique: jest.fn().mockResolvedValue({ id: "dietitian-1" }) },
      clientDietitianLink: { findFirst: jest.fn().mockResolvedValue({ id: "link-1" }) },
      dietPlan: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      dietPlanDay: { create: jest.fn().mockResolvedValue({ id: "day-new" }) },
      dietPlanMeal: { create: jest.fn().mockResolvedValue({ id: "meal-new" }) },
      dietPlanMealItem: { create: jest.fn() },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    service = new DietPlansService(prisma as unknown as PrismaService, { create: jest.fn() } as unknown as NotificationsService);
  });

  it("danışan vermeden plan oluşturur ve bağlantı kontrolü yapmaz", async () => {
    prisma.dietPlan.create.mockResolvedValue(planRow());

    const result = await service.create("user-1", { title: "Serbest plan", startDate: "2026-12-01" });

    expect(prisma.clientDietitianLink.findFirst).not.toHaveBeenCalled();
    expect(prisma.dietPlan.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ clientId: null, dietitianId: "dietitian-1", status: "DRAFT" }) }),
    );
    expect(result.clientId).toBeNull();
  });

  it("danışan verilirse yine bağlantıyı doğrular", async () => {
    prisma.clientDietitianLink.findFirst.mockResolvedValue(null);
    await expect(
      service.create("user-1", { clientId: "6f0c2c1e-6f5e-4f3e-9d58-0a1b2c3d4e5f", title: "x", startDate: "2026-12-01" }),
    ).rejects.toBeInstanceOf(ClientNotLinkedError);
  });

  it("listLibrary yalnızca kendi danışansız planlarını getirir", async () => {
    prisma.dietPlan.findMany.mockResolvedValue([planRow()]);

    const plans = await service.listLibrary("user-1");

    expect(prisma.dietPlan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { dietitianId: "dietitian-1", clientId: null } }),
    );
    expect(plans).toHaveLength(1);
  });

  it("danışansız plan danışana gönderilemez", async () => {
    prisma.dietPlan.findUnique.mockResolvedValue({ ...planRow(), days: [] });
    await expect(service.send("user-1", "plan-1")).rejects.toBeInstanceOf(DietPlanHasNoClientError);
  });

  describe("assignToClient", () => {
    const hierarchy = {
      ...planRow(),
      days: [
        {
          dayNumber: 1,
          meals: [
            {
              mealType: "BREAKFAST",
              plannedTime: null,
              note: "not",
              items: [
                { foodItemId: "food-1", recipeId: null, quantity: "100", unit: "GRAM" },
                { foodItemId: null, recipeId: null, quantity: "1", unit: "GRAM" },
              ],
            },
          ],
        },
      ],
    };

    it("planı danışan için yeni taslak olarak kopyalar, kaynak plana dokunmaz", async () => {
      prisma.dietPlan.findUnique.mockResolvedValue(hierarchy);
      prisma.dietPlan.create.mockResolvedValue(planRow({ id: "plan-2", clientId: "client-1" }));

      const result = await service.assignToClient("user-1", {
        dietPlanId: "plan-1",
        clientId: "client-1",
        startDate: "2026-12-10",
      });

      expect(prisma.dietPlan.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ clientId: "client-1", status: "DRAFT", title: "Serbest plan" }) }),
      );
      // geçersiz (besinsiz/tarifsiz) kalem kopyalanmaz
      expect(prisma.dietPlanMealItem.create).toHaveBeenCalledTimes(1);
      expect(prisma.dietPlan.update).not.toHaveBeenCalled();
      expect(result.clientId).toBe("client-1");
    });

    it("danışan bu diyetisyene bağlı değilse reddeder", async () => {
      prisma.clientDietitianLink.findFirst.mockResolvedValue(null);
      await expect(
        service.assignToClient("user-1", { dietPlanId: "plan-1", clientId: "client-9", startDate: "2026-12-10" }),
      ).rejects.toBeInstanceOf(ClientNotLinkedError);
    });

    it("başkasının planını atayamaz", async () => {
      prisma.dietPlan.findUnique.mockResolvedValue({ ...hierarchy, dietitianId: "baska" });
      await expect(
        service.assignToClient("user-1", { dietPlanId: "plan-1", clientId: "client-1", startDate: "2026-12-10" }),
      ).rejects.toBeInstanceOf(DietPlanAccessDeniedError);
    });
  });

  describe("updatePlan", () => {
    it("başlık ve kalori hedefini günceller", async () => {
      prisma.dietPlan.findUnique.mockResolvedValue(planRow());
      prisma.dietPlan.update.mockResolvedValue(planRow({ title: "Yeni", targetCalories: 2000 }));

      const result = await service.updatePlan("user-1", { dietPlanId: "plan-1", title: "Yeni", targetCalories: 2000 });

      expect(prisma.dietPlan.update).toHaveBeenCalledWith({
        where: { id: "plan-1" },
        data: { title: "Yeni", targetCalories: 2000 },
      });
      expect(result.title).toBe("Yeni");
    });

    it("tamamlanmış planı değiştirmez, başkasının planını reddeder", async () => {
      prisma.dietPlan.findUnique.mockResolvedValueOnce(planRow({ status: "COMPLETED" }));
      await expect(service.updatePlan("user-1", { dietPlanId: "plan-1", title: "x" })).rejects.toBeInstanceOf(
        DietPlanCompletedError,
      );
      prisma.dietPlan.findUnique.mockResolvedValueOnce(planRow({ dietitianId: "baska" }));
      await expect(service.updatePlan("user-1", { dietPlanId: "plan-1", title: "x" })).rejects.toBeInstanceOf(
        DietPlanAccessDeniedError,
      );
    });
  });
});
