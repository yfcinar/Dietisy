import { DietPlansService } from "./diet-plans.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { NotificationsService } from "../notifications/notifications.service";

describe("DietPlansService.frequentFoods", () => {
  let prisma: any;
  let service: DietPlansService;

  beforeEach(() => {
    prisma = {
      dietitianProfile: { findUnique: jest.fn().mockResolvedValue({ id: "dietitian-1" }) },
      dietPlanMealItem: { groupBy: jest.fn() },
      foodItem: { findMany: jest.fn() },
    };
    service = new DietPlansService(prisma as PrismaService, { create: jest.fn() } as unknown as NotificationsService);
  });

  it("yalnızca kendi planlarındaki besinleri kullanım sırasıyla döner", async () => {
    prisma.dietPlanMealItem.groupBy.mockResolvedValue([
      { foodItemId: "f2", _count: { foodItemId: 5 } },
      { foodItemId: "f1", _count: { foodItemId: 2 } },
    ]);
    // findMany sıralamayı garanti etmez; servis groupBy sırasını korumalı
    prisma.foodItem.findMany.mockResolvedValue([
      { id: "f1", name: "Elma", nutrientData: { calories: "52" } },
      { id: "f2", name: "Yumurta", nutrientData: { calories: "155" } },
    ]);

    const result = await service.frequentFoods("user-1");

    expect(prisma.dietPlanMealItem.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          dietPlanMeal: { dietPlanDay: { dietPlan: { dietitianId: "dietitian-1" } } },
        }),
        take: 8,
      }),
    );
    expect(result).toEqual([
      { id: "f2", name: "Yumurta", calories: 155, usageCount: 5 },
      { id: "f1", name: "Elma", calories: 52, usageCount: 2 },
    ]);
  });

  it("hiç kullanım yoksa boş döner ve besin sorgusu yapmaz; besin verisi eksikse atlar", async () => {
    prisma.dietPlanMealItem.groupBy.mockResolvedValue([]);
    expect(await service.frequentFoods("user-1")).toEqual([]);
    expect(prisma.foodItem.findMany).not.toHaveBeenCalled();

    prisma.dietPlanMealItem.groupBy.mockResolvedValue([{ foodItemId: "f1", _count: { foodItemId: 1 } }]);
    prisma.foodItem.findMany.mockResolvedValue([{ id: "f1", name: "Verisiz", nutrientData: null }]);
    expect(await service.frequentFoods("user-1")).toEqual([]);
  });
});
