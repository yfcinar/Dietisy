import { Injectable } from "@nestjs/common";
import type {
  ClientProfile,
  DietitianPublicSummary,
  PersonalEstimate,
  UpdateClientProfileInput,
} from "@fit-sihirbaz/shared";
import { PrismaService } from "../prisma/prisma.service";
import { toDietitianPublicSummary } from "../dietitians/dietitians.mapper";
import {
  AlreadyLinkedError,
  ClientProfileNotFoundError,
  ClientUserNotFoundError,
  DietitianNotFoundError,
} from "./clients.errors";
import { toClientProfile } from "./clients.mapper";
import { computePersonalEstimate } from "./personal-estimate";

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string): Promise<ClientProfile> {
    // clientProcedure zaten role === CLIENT olduğunu garanti ediyor; normalde kayıt
    // sırasında ClientProfile otomatik oluşur ama eski/tutarsız verilerde satır eksik
    // kalabilir. Hatayı kullanıcıya yansıtmak yerine burada kendiliğinden oluşturup
    // profil sayfasının kilitlenmesini önlüyoruz.
    const row = await this.prisma.clientProfile.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: { user: true },
    });
    return toClientProfile(row);
  }

  // Profildeki veriden danışana özel tahmini günlük değerler (enerji, makro, su...). Kilo olarak
  // varsa en son ölçüm (ilerleme kaydı), yoksa profildeki kilo kullanılır.
  async getPersonalEstimate(userId: string, now: Date = new Date()): Promise<PersonalEstimate> {
    const profile = await this.prisma.clientProfile.upsert({ where: { userId }, update: {}, create: { userId } });
    const [lastWeight, activePlan] = await Promise.all([
      this.prisma.progressLog.findFirst({
        where: { clientId: profile.id, weightKg: { not: null } },
        // Aynı gün birden fazla ölçüm varsa en son girilen geçerlidir.
        orderBy: [{ logDate: "desc" }, { createdAt: "desc" }],
        select: { weightKg: true, logDate: true },
      }),
      this.prisma.dietPlan.findFirst({
        where: { clientId: profile.id, status: "ACTIVE", targetCalories: { not: null } },
        orderBy: { startDate: "desc" },
        select: { targetCalories: true },
      }),
    ]);

    const toNumber = (value: unknown) => (value === null || value === undefined ? null : Number(value));
    const logWeight = toNumber(lastWeight?.weightKg);
    return computePersonalEstimate({
      birthDate: profile.birthDate,
      gender: profile.gender,
      heightCm: toNumber(profile.heightCm),
      weightKg: logWeight ?? toNumber(profile.currentWeightKg),
      weightSource: logWeight !== null ? "PROGRESS_LOG" : "PROFILE",
      weightDate: logWeight !== null ? (lastWeight?.logDate ?? null) : null,
      activityLevel: profile.activityLevel,
      goal: profile.goal,
      targetWeightKg: toNumber(profile.targetWeightKg),
      hasMedicalNotes: Boolean(profile.medicalNotes?.trim()),
      dietitianPlanCalories: activePlan?.targetCalories ?? null,
      now,
    });
  }

  async updateMyProfile(userId: string, input: UpdateClientProfileInput): Promise<ClientProfile> {
    const existing = await this.prisma.clientProfile.findUnique({ where: { userId } });
    if (!existing) {
      throw new ClientProfileNotFoundError();
    }
    const row = await this.prisma.clientProfile.update({
      where: { userId },
      data: {
        ...input,
        birthDate: input.birthDate ? new Date(input.birthDate) : undefined,
      },
      include: { user: true },
    });
    return toClientProfile(row);
  }

  async getMyDietitians(clientUserId: string): Promise<DietitianPublicSummary[]> {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId: clientUserId } });
    if (!clientProfile) {
      throw new ClientProfileNotFoundError();
    }

    const links = await this.prisma.clientDietitianLink.findMany({
      where: { clientId: clientProfile.id, status: "ACTIVE" },
      include: { dietitian: { include: { user: true } } },
      orderBy: { startedAt: "desc" },
    });

    return links.map((link) => toDietitianPublicSummary(link.dietitian));
  }

  async linkToDietitian(dietitianUserId: string, clientEmail: string): Promise<{ success: true }> {
    const dietitianProfile = await this.prisma.dietitianProfile.findUnique({
      where: { userId: dietitianUserId },
    });
    if (!dietitianProfile) {
      throw new DietitianNotFoundError();
    }

    const clientUser = await this.prisma.user.findUnique({ where: { email: clientEmail } });
    if (!clientUser || clientUser.role !== "CLIENT") {
      throw new ClientUserNotFoundError();
    }

    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId: clientUser.id } });
    if (!clientProfile) {
      throw new ClientUserNotFoundError();
    }

    const existingActiveLink = await this.prisma.clientDietitianLink.findFirst({
      where: { clientId: clientProfile.id, dietitianId: dietitianProfile.id, status: "ACTIVE" },
    });
    if (existingActiveLink) {
      throw new AlreadyLinkedError();
    }

    await this.prisma.clientDietitianLink.create({
      data: {
        clientId: clientProfile.id,
        dietitianId: dietitianProfile.id,
        status: "ACTIVE",
        startedAt: new Date(),
        source: "MANUAL_ADD",
      },
    });

    return { success: true };
  }
}
