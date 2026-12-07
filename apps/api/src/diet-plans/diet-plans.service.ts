import { Injectable, Logger } from "@nestjs/common";
import { DietPlanTemplateContentSchema } from "@dietisy/shared";
import type {
  AddDietPlanDayInput,
  ApplyDietPlanTemplateInput,
  ApplyDietPlanTemplateResult,
  DietPlanTemplateContent,
  DietPlanTemplateSummary,
  FrequentFood,
  PlanNutrientAnalysis,
  PlanNutrientAnalysisInput,
  SaveDietPlanAsTemplateInput,
  UpdateDietPlanMealInput,
  AddDietPlanMealInput,
  AddDietPlanMealItemInput,
  CreateDietPlanInput,
  AssignDietPlanToClientInput,
  UpdateDietPlanInput,
  DietPlanDayView,
  DietPlanDetail,
  DietPlanMealItemView,
  DietPlanMealView,
  DietPlanSummary,
  DuplicateForNewCalorieTargetInput,
  Role,
  UpdateDietPlanMealItemInput,
} from "@dietisy/shared";
import { PrismaService } from "../prisma/prisma.service";
import { MailNotifier } from "../mail/mail.notifier";
import { buildPlanAnalysis } from "./diet-plans.analysis";
import { NotificationsService } from "../notifications/notifications.service";
import { AccessLogService } from "../access-log/access-log.service";
import {
  ClientNotLinkedError,
  DietPlanAccessDeniedError,
  DietPlanDayNotFoundError,
  DietPlanFoodItemNotFoundError,
  DietPlanCompletedError,
  DietPlanHasNoClientError,
  DietPlanHasNoItemsError,
  DietPlanItemNotFoundError,
  DietPlanMealNotFoundError,
  DietPlanNotDraftError,
  DietPlanNotFoundError,
  DietPlanRecipeNotFoundError,
  DietPlanTemplateNotFoundError,
  DietitianProfileNotFoundError,
  EmptyDietPlanError,
  MissingClientIdError,
} from "./diet-plans.errors";
import {
  buildDayView,
  buildMealItemView,
  buildMealView,
  type DietPlanWithHierarchy,
  toDietPlanDetail,
  toDietPlanSummary,
  toTemplateSummary,
} from "./diet-plans.mapper";

const RECIPE_INCLUDE = {
  ingredients: { include: { foodItem: { include: { nutrientData: true } } } },
};

const MEAL_ITEM_INCLUDE = {
  foodItem: { include: { nutrientData: true } },
  recipe: { include: RECIPE_INCLUDE },
};

const CLIENT_VISIBLE_STATUSES: Array<"ACTIVE" | "COMPLETED"> = ["ACTIVE", "COMPLETED"];

const PLAN_HIERARCHY_INCLUDE = {
  days: {
    orderBy: { dayNumber: "asc" as const },
    include: {
      meals: {
        orderBy: { createdAt: "asc" as const },
        include: {
          items: {
            include: MEAL_ITEM_INCLUDE,
          },
        },
      },
    },
  },
};

@Injectable()
export class DietPlansService {
  private readonly logger = new Logger(DietPlansService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    // KVKK erişim kaydı; opsiyonel (birim testlerde verilmeden de kurulabilir).
    private readonly accessLog?: AccessLogService,
    // Olay e-postaları; opsiyonel (birim testlerde verilmeden de kurulabilir).
    private readonly mailer?: MailNotifier,
  ) {}

  async create(dietitianUserId: string, input: CreateDietPlanInput): Promise<DietPlanSummary> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    // clientId yoksa plan danışansız "serbest plan" olarak kütüphaneye yazılır.
    if (input.clientId) {
      await this.assertClientLinked(dietitianProfile.id, input.clientId);
    }

    const plan = await this.prisma.dietPlan.create({
      data: {
        clientId: input.clientId ?? null,
        dietitianId: dietitianProfile.id,
        title: input.title,
        startDate: new Date(input.startDate),
        endDate: input.endDate ? new Date(input.endDate) : undefined,
        targetCalories: input.targetCalories,
        targetProteinG: input.targetProteinG,
        targetCarbsG: input.targetCarbsG,
        targetFatG: input.targetFatG,
        status: "DRAFT",
      },
    });

    return toDietPlanSummary(plan);
  }

  async addDay(dietitianUserId: string, input: AddDietPlanDayInput): Promise<DietPlanDayView> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const plan = await this.prisma.dietPlan.findUnique({ where: { id: input.dietPlanId } });
    if (!plan) {
      throw new DietPlanNotFoundError();
    }
    if (plan.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }

    const day = await this.prisma.dietPlanDay.create({
      data: { dietPlanId: input.dietPlanId, dayNumber: input.dayNumber },
    });

    return { id: day.id, dayNumber: day.dayNumber, meals: [], totals: { calories: 0, protein: 0, carbs: 0, fat: 0 } };
  }

  async addMeal(dietitianUserId: string, input: AddDietPlanMealInput): Promise<DietPlanMealView> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const day = await this.prisma.dietPlanDay.findUnique({
      where: { id: input.dietPlanDayId },
      include: { dietPlan: true },
    });
    if (!day) {
      throw new DietPlanDayNotFoundError();
    }
    if (day.dietPlan.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }

    const meal = await this.prisma.dietPlanMeal.create({
      data: {
        dietPlanDayId: input.dietPlanDayId,
        mealType: input.mealType,
        plannedTime: input.plannedTime ? new Date(`1970-01-01T${input.plannedTime}:00Z`) : undefined,
        note: input.note || undefined,
      },
    });

    return {
      id: meal.id,
      mealType: meal.mealType,
      plannedTime: input.plannedTime ?? null,
      note: input.note || null,
      items: [],
      totals: { calories: 0, protein: 0, carbs: 0, fat: 0 },
    };
  }

  async addMealItem(dietitianUserId: string, input: AddDietPlanMealItemInput): Promise<DietPlanMealItemView> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const meal = await this.prisma.dietPlanMeal.findUnique({
      where: { id: input.dietPlanMealId },
      include: { dietPlanDay: { include: { dietPlan: true } } },
    });
    if (!meal) {
      throw new DietPlanMealNotFoundError();
    }
    if (meal.dietPlanDay.dietPlan.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }

    if (input.recipeId) {
      const recipe = await this.prisma.recipe.findUnique({
        where: { id: input.recipeId },
        include: RECIPE_INCLUDE,
      });
      if (!recipe) {
        throw new DietPlanRecipeNotFoundError();
      }
      const item = await this.prisma.dietPlanMealItem.create({
        data: {
          dietPlanMealId: input.dietPlanMealId,
          recipeId: input.recipeId,
          quantity: input.quantity,
          unit: input.unit,
        },
      });
      return buildMealItemView({ ...item, foodItem: null, recipe });
    }

    const foodItem = await this.prisma.foodItem.findUnique({
      where: { id: input.foodItemId },
      include: { nutrientData: true },
    });
    if (!foodItem || !foodItem.nutrientData) {
      throw new DietPlanFoodItemNotFoundError();
    }

    const item = await this.prisma.dietPlanMealItem.create({
      data: {
        dietPlanMealId: input.dietPlanMealId,
        foodItemId: input.foodItemId,
        quantity: input.quantity,
        unit: input.unit,
      },
    });

    return buildMealItemView({ ...item, foodItem, recipe: null });
  }

  // Miktar/birim güncellemesi hem taslakta hem gönderilmiş (ACTIVE) planda yapılabilir; kayıt silinmediği
  // için danışanın günlük işaretleri korunur. Tamamlanmış plan değiştirilemez.
  async updateMealItem(dietitianUserId: string, input: UpdateDietPlanMealItemInput): Promise<DietPlanMealItemView> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const item = await this.prisma.dietPlanMealItem.findUnique({
      where: { id: input.dietPlanMealItemId },
      include: { dietPlanMeal: { include: { dietPlanDay: { include: { dietPlan: true } } } } },
    });
    if (!item) {
      throw new DietPlanItemNotFoundError();
    }
    const plan = item.dietPlanMeal.dietPlanDay.dietPlan;
    if (plan.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }
    if (plan.status !== "DRAFT" && plan.status !== "ACTIVE") {
      throw new DietPlanCompletedError();
    }
    // Tarif kalemleri her zaman porsiyon cinsindendir.
    const unit = item.recipeId ? "PORTION" : input.unit;

    const updated = await this.prisma.dietPlanMealItem.update({
      where: { id: item.id },
      data: { quantity: input.quantity, unit },
      include: MEAL_ITEM_INCLUDE,
    });
    return buildMealItemView(updated);
  }

  async removeMealItem(dietitianUserId: string, itemId: string): Promise<void> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const item = await this.prisma.dietPlanMealItem.findUnique({
      where: { id: itemId },
      include: { dietPlanMeal: { include: { dietPlanDay: { include: { dietPlan: true } } } } },
    });
    if (!item) {
      throw new DietPlanItemNotFoundError();
    }
    this.assertDraftOwnedBy(item.dietPlanMeal.dietPlanDay.dietPlan, dietitianProfile.id);
    await this.prisma.dietPlanMealItem.delete({ where: { id: itemId } });
  }

  async removeMeal(dietitianUserId: string, mealId: string): Promise<void> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const meal = await this.prisma.dietPlanMeal.findUnique({
      where: { id: mealId },
      include: { dietPlanDay: { include: { dietPlan: true } } },
    });
    if (!meal) {
      throw new DietPlanMealNotFoundError();
    }
    this.assertDraftOwnedBy(meal.dietPlanDay.dietPlan, dietitianProfile.id);
    await this.prisma.dietPlanMeal.delete({ where: { id: mealId } });
  }

  async removeDay(dietitianUserId: string, dayId: string): Promise<void> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const day = await this.prisma.dietPlanDay.findUnique({ where: { id: dayId }, include: { dietPlan: true } });
    if (!day) {
      throw new DietPlanDayNotFoundError();
    }
    this.assertDraftOwnedBy(day.dietPlan, dietitianProfile.id);
    await this.prisma.dietPlanDay.delete({ where: { id: dayId } });
  }

  // Bir günü (öğünleri ve besinleriyle) planın sonuna yeni gün olarak kopyalar; haftalık
  // diyetlerde aynı günü tekrar tekrar elle girme ihtiyacını ortadan kaldırır.
  async copyDay(dietitianUserId: string, dayId: string): Promise<DietPlanDayView> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const day = await this.prisma.dietPlanDay.findUnique({
      where: { id: dayId },
      include: { dietPlan: true, meals: { orderBy: { createdAt: "asc" }, include: { items: true } } },
    });
    if (!day) {
      throw new DietPlanDayNotFoundError();
    }
    this.assertDraftOwnedBy(day.dietPlan, dietitianProfile.id);

    const newDayId = await this.prisma.$transaction(async (tx) => {
      const last = await tx.dietPlanDay.aggregate({
        where: { dietPlanId: day.dietPlanId },
        _max: { dayNumber: true },
      });
      const newDay = await tx.dietPlanDay.create({
        data: { dietPlanId: day.dietPlanId, dayNumber: (last._max.dayNumber ?? 0) + 1 },
      });
      for (const meal of day.meals) {
        const newMeal = await tx.dietPlanMeal.create({
          data: { dietPlanDayId: newDay.id, mealType: meal.mealType, plannedTime: meal.plannedTime, note: meal.note },
        });
        for (const item of meal.items) {
          await tx.dietPlanMealItem.create({
            data: {
              dietPlanMealId: newMeal.id,
              foodItemId: item.foodItemId,
              recipeId: item.recipeId,
              quantity: item.quantity,
              unit: item.unit,
            },
          });
        }
      }
      return newDay.id;
    });

    const copied = await this.prisma.dietPlanDay.findUnique({
      where: { id: newDayId },
      include: PLAN_HIERARCHY_INCLUDE.days.include,
    });
    if (!copied) {
      throw new DietPlanDayNotFoundError();
    }
    return buildDayView(copied);
  }

  // Öğün saati/notu: taslakta ve gönderilmiş planda değiştirilebilir, tamamlanmış planda değiştirilemez.
  async updateMeal(dietitianUserId: string, input: UpdateDietPlanMealInput): Promise<DietPlanMealView> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const meal = await this.prisma.dietPlanMeal.findUnique({
      where: { id: input.dietPlanMealId },
      include: { dietPlanDay: { include: { dietPlan: true } } },
    });
    if (!meal) {
      throw new DietPlanMealNotFoundError();
    }
    const plan = meal.dietPlanDay.dietPlan;
    if (plan.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }
    if (plan.status !== "DRAFT" && plan.status !== "ACTIVE") {
      throw new DietPlanCompletedError();
    }

    const updated = await this.prisma.dietPlanMeal.update({
      where: { id: meal.id },
      data: {
        ...(input.plannedTime !== undefined && {
          plannedTime: input.plannedTime ? new Date(`1970-01-01T${input.plannedTime}:00Z`) : null,
        }),
        ...(input.note !== undefined && { note: input.note || null }),
      },
      include: { items: { include: MEAL_ITEM_INCLUDE } },
    });
    return buildMealView(updated);
  }

  // Diyetisyenin tüm planlarında en çok kullandığı besinler; besin eklerken tek tıkla seçim için.
  async frequentFoods(dietitianUserId: string, limit = 8): Promise<FrequentFood[]> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const grouped = await this.prisma.dietPlanMealItem.groupBy({
      by: ["foodItemId"],
      where: {
        foodItemId: { not: null },
        dietPlanMeal: { dietPlanDay: { dietPlan: { dietitianId: dietitianProfile.id } } },
      },
      _count: { foodItemId: true },
      orderBy: { _count: { foodItemId: "desc" } },
      take: limit,
    });
    const ids = grouped.flatMap((row) => (row.foodItemId ? [row.foodItemId] : []));
    if (ids.length === 0) {
      return [];
    }
    const foods = await this.prisma.foodItem.findMany({
      where: { id: { in: ids } },
      include: { nutrientData: true },
    });
    const byId = new Map(foods.map((food) => [food.id, food]));
    return grouped.flatMap((row) => {
      const food = row.foodItemId ? byId.get(row.foodItemId) : undefined;
      if (!food || !food.nutrientData) return [];
      return [
        {
          id: food.id,
          name: food.name,
          calories: Number(food.nutrientData.calories),
          usageCount: row._count.foodItemId,
        },
      ];
    });
  }

  // ── Şablonlar ──────────────────────────────────────────────

  // Mevcut planın yapısını (besin kimlikleri + miktarlar) şablon olarak saklar.
  async saveAsTemplate(dietitianUserId: string, input: SaveDietPlanAsTemplateInput): Promise<DietPlanTemplateSummary> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const plan = await this.loadPlanHierarchy(input.dietPlanId);
    if (!plan) {
      throw new DietPlanNotFoundError();
    }
    if (plan.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }

    const content: DietPlanTemplateContent = {
      days: plan.days.map((day) => ({
        dayNumber: day.dayNumber,
        meals: day.meals.map((meal) => ({
          mealType: meal.mealType,
          plannedTime: meal.plannedTime ? meal.plannedTime.toISOString().slice(11, 16) : null,
          note: meal.note ?? null,
          items: meal.items.map((item) => ({
            foodItemId: item.foodItemId,
            recipeId: item.recipeId,
            quantity: Number(item.quantity),
            unit: item.unit,
          })),
        })),
      })),
    };
    if (!content.days.some((day) => day.meals.some((meal) => meal.items.length > 0))) {
      throw new EmptyDietPlanError();
    }

    const template = await this.prisma.dietPlanTemplate.create({
      data: {
        dietitianId: dietitianProfile.id,
        name: input.name,
        description: input.description,
        targetCalories: plan.targetCalories,
        content,
      },
    });
    return toTemplateSummary(template, content);
  }

  async listTemplates(dietitianUserId: string): Promise<DietPlanTemplateSummary[]> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const templates = await this.prisma.dietPlanTemplate.findMany({
      where: { dietitianId: dietitianProfile.id },
      orderBy: { createdAt: "desc" },
    });
    return templates.map((template) => {
      const parsed = DietPlanTemplateContentSchema.safeParse(template.content);
      return toTemplateSummary(template, parsed.success ? parsed.data : { days: [] });
    });
  }

  async deleteTemplate(dietitianUserId: string, templateId: string): Promise<void> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const template = await this.prisma.dietPlanTemplate.findUnique({ where: { id: templateId } });
    if (!template) {
      throw new DietPlanTemplateNotFoundError();
    }
    if (template.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }
    await this.prisma.dietPlanTemplate.delete({ where: { id: templateId } });
  }

  // Şablondan danışan için yeni bir DRAFT plan üretir. Şablondaki besin/tarif sonradan silinmişse
  // o kalem atlanır ve atlanan kalem sayısı döner.
  async applyTemplate(dietitianUserId: string, input: ApplyDietPlanTemplateInput): Promise<ApplyDietPlanTemplateResult> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    if (input.clientId) {
      await this.assertClientLinked(dietitianProfile.id, input.clientId);
    }
    const template = await this.prisma.dietPlanTemplate.findUnique({ where: { id: input.templateId } });
    if (!template) {
      throw new DietPlanTemplateNotFoundError();
    }
    if (template.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }
    const parsed = DietPlanTemplateContentSchema.safeParse(template.content);
    if (!parsed.success) {
      throw new DietPlanTemplateNotFoundError();
    }
    const content = parsed.data;

    const foodIds = new Set<string>();
    const recipeIds = new Set<string>();
    for (const item of content.days.flatMap((d) => d.meals.flatMap((m) => m.items))) {
      if (item.foodItemId) foodIds.add(item.foodItemId);
      if (item.recipeId) recipeIds.add(item.recipeId);
    }
    const [foods, recipes] = await Promise.all([
      this.prisma.foodItem.findMany({ where: { id: { in: [...foodIds] } }, select: { id: true } }),
      this.prisma.recipe.findMany({ where: { id: { in: [...recipeIds] } }, select: { id: true } }),
    ]);
    const existingFood = new Set(foods.map((f) => f.id));
    const existingRecipe = new Set(recipes.map((r) => r.id));

    let skippedItems = 0;
    const plan = await this.prisma.$transaction(async (tx) => {
      const created = await tx.dietPlan.create({
        data: {
          clientId: input.clientId ?? null,
          dietitianId: dietitianProfile.id,
          title: input.title,
          startDate: new Date(input.startDate),
          targetCalories: input.targetCalories ?? template.targetCalories ?? undefined,
          status: "DRAFT",
        },
      });
      for (const day of content.days) {
        const newDay = await tx.dietPlanDay.create({ data: { dietPlanId: created.id, dayNumber: day.dayNumber } });
        for (const meal of day.meals) {
          const newMeal = await tx.dietPlanMeal.create({
            data: {
              dietPlanDayId: newDay.id,
              mealType: meal.mealType,
              plannedTime: meal.plannedTime ? new Date(`1970-01-01T${meal.plannedTime}:00Z`) : undefined,
              note: meal.note ?? undefined,
            },
          });
          for (const item of meal.items) {
            const available = item.recipeId
              ? existingRecipe.has(item.recipeId)
              : item.foodItemId !== null && existingFood.has(item.foodItemId);
            if (!available) {
              skippedItems += 1;
              continue;
            }
            await tx.dietPlanMealItem.create({
              data: {
                dietPlanMealId: newMeal.id,
                foodItemId: item.recipeId ? undefined : item.foodItemId,
                recipeId: item.recipeId ?? undefined,
                quantity: item.quantity,
                unit: item.unit,
              },
            });
          }
        }
      }
      return created;
    });

    return { plan: toDietPlanSummary(plan), skippedItems };
  }

  private assertDraftOwnedBy(plan: { dietitianId: string | null; status: string }, dietitianProfileId: string) {
    if (plan.dietitianId !== dietitianProfileId) {
      throw new DietPlanAccessDeniedError();
    }
    if (plan.status !== "DRAFT") {
      throw new DietPlanNotDraftError();
    }
  }

  async getById(userId: string, role: Role, dietPlanId: string): Promise<DietPlanDetail> {
    const plan = await this.loadPlanHierarchy(dietPlanId);
    if (!plan) {
      throw new DietPlanNotFoundError();
    }
    await this.assertCanViewPlan(userId, role, plan);
    if (role === "DIETITIAN" && plan.clientId) {
      await this.accessLog?.record({ userId, role }, plan.clientId, "DIET_PLAN");
    }
    return toDietPlanDetail(plan);
  }

  // Mikro besin analizi (vitamin/mineral): referans yaş ve cinsiyet danışanın profilinden, yoksa girdiden ya da yetişkin varsayılandan.
  async analyze(userId: string, role: Role, input: PlanNutrientAnalysisInput): Promise<PlanNutrientAnalysis> {
    const plan = await this.loadPlanHierarchy(input.dietPlanId);
    if (!plan) {
      throw new DietPlanNotFoundError();
    }
    await this.assertCanViewPlan(userId, role, plan);
    if (role === "DIETITIAN" && plan.clientId) {
      await this.accessLog?.record({ userId, role }, plan.clientId, "DIET_PLAN");
    }

    let clientGender: "MALE" | "FEMALE" | null = null;
    let clientAge: number | null = null;
    if (plan.clientId) {
      const client = await this.prisma.clientProfile.findUnique({ where: { id: plan.clientId } });
      if (client?.gender === "MALE" || client?.gender === "FEMALE") clientGender = client.gender;
      if (client?.birthDate) {
        const now = new Date();
        let age = now.getFullYear() - client.birthDate.getFullYear();
        const hadBirthday =
          now.getMonth() > client.birthDate.getMonth() ||
          (now.getMonth() === client.birthDate.getMonth() && now.getDate() >= client.birthDate.getDate());
        if (!hadBirthday) age -= 1;
        clientAge = age;
      }
    }
    const fromInput = input.gender !== undefined || input.ageYears !== undefined;
    const reference = {
      gender: input.gender ?? clientGender ?? ("FEMALE" as const),
      ageYears: Math.min(100, Math.max(14, input.ageYears ?? clientAge ?? 30)),
      source: fromInput ? ("INPUT" as const) : clientGender && clientAge !== null ? ("CLIENT" as const) : ("DEFAULT" as const),
    };
    return buildPlanAnalysis(plan, reference);
  }

  async list(userId: string, role: Role, clientId?: string): Promise<DietPlanSummary[]> {
    if (role === "CLIENT") {
      const profile = await this.prisma.clientProfile.findUnique({ where: { userId } });
      if (!profile) {
        throw new DietPlanAccessDeniedError();
      }
      // Danışan yalnızca kendisine gönderilmiş (ACTIVE) veya tamamlanmış planları görür;
      // diyetisyenin henüz göndermediği taslaklar (DRAFT) danışana görünmez.
      const plans = await this.prisma.dietPlan.findMany({
        where: { clientId: profile.id, status: { in: CLIENT_VISIBLE_STATUSES } },
        orderBy: { createdAt: "desc" },
      });
      return plans.map(toDietPlanSummary);
    }

    if (role === "DIETITIAN") {
      if (!clientId) {
        throw new MissingClientIdError();
      }
      const profile = await this.getOwnDietitianProfile(userId);
      await this.accessLog?.record({ userId, role }, clientId, "DIET_PLAN");
      const plans = await this.prisma.dietPlan.findMany({
        where: { clientId, dietitianId: profile.id },
        orderBy: { createdAt: "desc" },
      });
      return plans.map(toDietPlanSummary);
    }

    throw new DietPlanAccessDeniedError();
  }

  // Diyetisyenin danışansız serbest planları ("Plan kütüphanem"), en son güncellenen başta.
  async listLibrary(dietitianUserId: string): Promise<DietPlanSummary[]> {
    const profile = await this.getOwnDietitianProfile(dietitianUserId);
    const plans = await this.prisma.dietPlan.findMany({
      where: { dietitianId: profile.id, clientId: null },
      orderBy: { updatedAt: "desc" },
    });
    return plans.map(toDietPlanSummary);
  }

  // Plan başlığı ve kalori hedefini günceller (gönderilmiş planda da: yalnızca üst bilgi, içerik değil).
  async updatePlan(dietitianUserId: string, input: UpdateDietPlanInput): Promise<DietPlanSummary> {
    const profile = await this.getOwnDietitianProfile(dietitianUserId);
    const plan = await this.prisma.dietPlan.findUnique({ where: { id: input.dietPlanId } });
    if (!plan) {
      throw new DietPlanNotFoundError();
    }
    if (plan.dietitianId !== profile.id) {
      throw new DietPlanAccessDeniedError();
    }
    if (plan.status === "COMPLETED") {
      throw new DietPlanCompletedError();
    }
    const updated = await this.prisma.dietPlan.update({
      where: { id: plan.id },
      data: {
        title: input.title ?? undefined,
        targetCalories: input.targetCalories === undefined ? undefined : input.targetCalories,
      },
    });
    return toDietPlanSummary(updated);
  }

  // Planı (genellikle serbest planı) bir danışana atar: danışan için yeni bir DRAFT kopya üretilir,
  // kaynak plan kütüphanede aynen kalır. Danışana göndermek ayrı adımdır (send).
  async assignToClient(dietitianUserId: string, input: AssignDietPlanToClientInput): Promise<DietPlanSummary> {
    const profile = await this.getOwnDietitianProfile(dietitianUserId);
    await this.assertClientLinked(profile.id, input.clientId);
    const original = await this.loadPlanHierarchy(input.dietPlanId);
    if (!original) {
      throw new DietPlanNotFoundError();
    }
    if (original.dietitianId !== profile.id) {
      throw new DietPlanAccessDeniedError();
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const plan = await tx.dietPlan.create({
        data: {
          clientId: input.clientId,
          dietitianId: profile.id,
          title: input.title ?? original.title,
          startDate: new Date(input.startDate),
          targetCalories: original.targetCalories,
          targetProteinG: original.targetProteinG,
          targetCarbsG: original.targetCarbsG,
          targetFatG: original.targetFatG,
          status: "DRAFT",
        },
      });
      for (const day of original.days) {
        const newDay = await tx.dietPlanDay.create({ data: { dietPlanId: plan.id, dayNumber: day.dayNumber } });
        for (const meal of day.meals) {
          const newMeal = await tx.dietPlanMeal.create({
            data: { dietPlanDayId: newDay.id, mealType: meal.mealType, plannedTime: meal.plannedTime, note: meal.note },
          });
          for (const item of meal.items) {
            if (!item.recipeId && !item.foodItemId) continue;
            await tx.dietPlanMealItem.create({
              data: {
                dietPlanMealId: newMeal.id,
                foodItemId: item.recipeId ? undefined : item.foodItemId,
                recipeId: item.recipeId ?? undefined,
                quantity: item.quantity,
                unit: item.unit,
              },
            });
          }
        }
      }
      return plan;
    });
    return toDietPlanSummary(created);
  }

  // Taslak (DRAFT) planı danışana gönderir: plan ACTIVE olur, danışanın "Diyetlerim" sayfasında
  // ve günlük takibinde görünür. Aynı diyetisyenin aynı danışana verdiği önceki aktif plan
  // tamamlanmış (COMPLETED) sayılır; böylece takip ekranında iki aktif plan çakışmaz.
  async send(dietitianUserId: string, dietPlanId: string): Promise<DietPlanSummary> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const plan = await this.loadPlanHierarchy(dietPlanId);
    if (!plan) {
      throw new DietPlanNotFoundError();
    }
    if (plan.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }
    if (!plan.clientId) {
      throw new DietPlanHasNoClientError();
    }
    await this.assertClientLinked(dietitianProfile.id, plan.clientId);
    if (plan.status !== "DRAFT") {
      throw new DietPlanNotDraftError();
    }
    if (!plan.days.some((day) => day.meals.some((meal) => meal.items.length > 0))) {
      throw new DietPlanHasNoItemsError();
    }

    const sent = await this.prisma.$transaction(async (tx) => {
      await tx.dietPlan.updateMany({
        where: { clientId: plan.clientId, dietitianId: dietitianProfile.id, status: "ACTIVE", id: { not: plan.id } },
        data: { status: "COMPLETED" },
      });
      return tx.dietPlan.update({ where: { id: plan.id }, data: { status: "ACTIVE" } });
    });

    // Bildirim best-effort: gönderilemese de plan zaten danışana ulaşmıştır.
    try {
      const client = await this.prisma.clientProfile.findUnique({ where: { id: plan.clientId } });
      if (client) {
        await this.notifications.create(client.userId, "DIET_PLAN_SENT", { dietPlanId: plan.id, title: plan.title });
      }
    } catch (error) {
      this.logger.warn(`Diyet planı bildirimi gönderilemedi (planId=${plan.id}): ${(error as Error).message}`);
    }
    await this.emailPlanToClient(dietitianUserId, plan);

    return toDietPlanSummary(sent);
  }

  // Danışana "yeni planın hazır" e-postası; en iyi çaba, hata plan gönderimini etkilemez.
  private async emailPlanToClient(
    dietitianUserId: string,
    plan: { id: string; clientId: string | null; title: string; targetCalories: number | null; startDate: Date },
  ): Promise<void> {
    if (!this.mailer || !plan.clientId) return;
    try {
      const [client, dietitian] = await Promise.all([
        this.prisma.clientProfile.findUnique({ where: { id: plan.clientId }, include: { user: true } }),
        this.prisma.user.findUnique({ where: { id: dietitianUserId } }),
      ]);
      if (!client?.user || !dietitian) return;
      await this.mailer.dietPlanReady(client.user.email, {
        clientFirstName: client.user.firstName,
        dietitianName: `Dyt. ${dietitian.firstName} ${dietitian.lastName}`,
        planTitle: plan.title,
        targetCalories: plan.targetCalories,
        startDate: new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(
          plan.startDate,
        ),
      });
    } catch (error) {
      this.logger.warn(`Plan e-postası hazırlanamadı (planId=${plan.id}): ${(error as Error).message}`);
    }
  }

  async duplicateForNewCalorieTarget(
    dietitianUserId: string,
    input: DuplicateForNewCalorieTargetInput,
  ): Promise<DietPlanDetail> {
    const dietitianProfile = await this.getOwnDietitianProfile(dietitianUserId);
    const original = await this.loadPlanHierarchy(input.dietPlanId);
    if (!original) {
      throw new DietPlanNotFoundError();
    }
    if (original.dietitianId !== dietitianProfile.id) {
      throw new DietPlanAccessDeniedError();
    }

    const originalDetail = toDietPlanDetail(original);
    if (originalDetail.totals.calories <= 0) {
      throw new EmptyDietPlanError();
    }
    const scaleFactor = input.newTargetCalories / originalDetail.totals.calories;

    const newPlanId = await this.prisma.$transaction(async (tx) => {
      const newPlan = await tx.dietPlan.create({
        data: {
          clientId: original.clientId,
          dietitianId: original.dietitianId,
          title: input.newTitle ?? `${original.title} (${input.newTargetCalories} kcal)`,
          startDate: original.startDate,
          endDate: original.endDate,
          targetCalories: input.newTargetCalories,
          targetProteinG: original.targetProteinG ? Number(original.targetProteinG) * scaleFactor : undefined,
          targetCarbsG: original.targetCarbsG ? Number(original.targetCarbsG) * scaleFactor : undefined,
          targetFatG: original.targetFatG ? Number(original.targetFatG) * scaleFactor : undefined,
          status: "DRAFT",
        },
      });

      for (const day of original.days) {
        const newDay = await tx.dietPlanDay.create({
          data: { dietPlanId: newPlan.id, dayNumber: day.dayNumber },
        });
        for (const meal of day.meals) {
          const newMeal = await tx.dietPlanMeal.create({
            data: {
              dietPlanDayId: newDay.id,
              mealType: meal.mealType,
              plannedTime: meal.plannedTime,
              note: meal.note,
            },
          });
          for (const item of meal.items) {
            if (item.recipeId) {
              await tx.dietPlanMealItem.create({
                data: {
                  dietPlanMealId: newMeal.id,
                  recipeId: item.recipeId,
                  quantity: Number(item.quantity) * scaleFactor,
                  unit: item.unit,
                },
              });
              continue;
            }
            if (!item.foodItemId) continue;
            await tx.dietPlanMealItem.create({
              data: {
                dietPlanMealId: newMeal.id,
                foodItemId: item.foodItemId,
                quantity: Number(item.quantity) * scaleFactor,
                unit: item.unit,
              },
            });
          }
        }
      }

      return newPlan.id;
    });

    const newPlan = await this.loadPlanHierarchy(newPlanId);
    if (!newPlan) {
      throw new DietPlanNotFoundError();
    }
    return toDietPlanDetail(newPlan);
  }

  private async getOwnDietitianProfile(userId: string) {
    const profile = await this.prisma.dietitianProfile.findUnique({ where: { userId } });
    if (!profile) {
      throw new DietitianProfileNotFoundError();
    }
    return profile;
  }

  private async assertClientLinked(dietitianProfileId: string, clientId: string) {
    const link = await this.prisma.clientDietitianLink.findFirst({
      where: { dietitianId: dietitianProfileId, clientId, status: "ACTIVE" },
    });
    if (!link) {
      throw new ClientNotLinkedError();
    }
  }

  private async assertCanViewPlan(
    userId: string,
    role: Role,
    plan: { clientId: string | null; dietitianId: string | null; status: string },
  ) {
    if (role === "DIETITIAN") {
      const profile = await this.prisma.dietitianProfile.findUnique({ where: { userId } });
      if (!profile || plan.dietitianId !== profile.id) {
        throw new DietPlanAccessDeniedError();
      }
      return;
    }
    if (role === "CLIENT") {
      const profile = await this.prisma.clientProfile.findUnique({ where: { userId } });
      if (!profile || plan.clientId !== profile.id) {
        throw new DietPlanAccessDeniedError();
      }
      // Gönderilmemiş taslak, danışan için "yok" gibi davranır (varlığı bile sızdırılmaz).
      if (!(CLIENT_VISIBLE_STATUSES as string[]).includes(plan.status)) {
        throw new DietPlanNotFoundError();
      }
      return;
    }
    throw new DietPlanAccessDeniedError();
  }

  private async loadPlanHierarchy(dietPlanId: string): Promise<DietPlanWithHierarchy | null> {
    return this.prisma.dietPlan.findUnique({
      where: { id: dietPlanId },
      include: PLAN_HIERARCHY_INCLUDE,
    });
  }
}
