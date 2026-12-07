import { Injectable } from "@nestjs/common";
import type { AddProgressLogInput, BodyAnalysis, ProgressLog, Role } from "@dietisy/shared";
import { analyzeBody } from "./progress.body-analysis";
import { PrismaService } from "../prisma/prisma.service";
import { AccessLogService } from "../access-log/access-log.service";
import {
  ClientProfileNotFoundError,
  DietitianProfileNotFoundError,
  MissingClientIdError,
  ProgressAccessDeniedError,
} from "./progress.errors";
import { toProgressLog } from "./progress.mapper";

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    // KVKK erişim kaydı; opsiyonel (birim testlerde verilmeden de kurulabilir).
    private readonly accessLog?: AccessLogService,
  ) {}

  async addLog(clientUserId: string, input: AddProgressLogInput): Promise<ProgressLog> {
    const clientProfile = await this.prisma.clientProfile.findUnique({ where: { userId: clientUserId } });
    if (!clientProfile) {
      throw new ClientProfileNotFoundError();
    }

    const log = await this.prisma.progressLog.create({
      data: {
        clientId: clientProfile.id,
        logDate: new Date(input.logDate),
        weightKg: input.weightKg,
        bodyFatPercent: input.bodyFatPercent,
        waistCm: input.waistCm,
        hipCm: input.hipCm,
        photoUrls: input.photoUrls ?? [],
        notes: input.notes,
      },
    });
    return toProgressLog(log);
  }

  // Vücut analizi raporu: erişim kuralları list ile aynıdır (danışan kendi, diyetisyen bağlı danışanı).
  async bodyAnalysis(userId: string, role: Role, clientId?: string): Promise<BodyAnalysis> {
    const resolvedClientId = await this.resolveClientId(userId, role, clientId);
    const [profile, logs] = await Promise.all([
      this.prisma.clientProfile.findUnique({ where: { id: resolvedClientId } }),
      this.prisma.progressLog.findMany({ where: { clientId: resolvedClientId }, orderBy: { logDate: "asc" } }),
    ]);
    let ageYears: number | null = null;
    if (profile?.birthDate) {
      const now = new Date();
      ageYears = now.getFullYear() - profile.birthDate.getFullYear();
      const hadBirthday =
        now.getMonth() > profile.birthDate.getMonth() ||
        (now.getMonth() === profile.birthDate.getMonth() && now.getDate() >= profile.birthDate.getDate());
      if (!hadBirthday) ageYears -= 1;
    }
    const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));
    return analyzeBody({
      gender: profile?.gender === "MALE" || profile?.gender === "FEMALE" ? profile.gender : null,
      ageYears,
      heightCm: num(profile?.heightCm),
      logs: logs.map((log) => ({
        logDate: log.logDate.toISOString().slice(0, 10),
        weightKg: num(log.weightKg),
        bodyFatPercent: num(log.bodyFatPercent),
        waistCm: num(log.waistCm),
        hipCm: num(log.hipCm),
      })),
    });
  }

  async list(userId: string, role: Role, clientId?: string): Promise<ProgressLog[]> {
    const resolvedClientId = await this.resolveClientId(userId, role, clientId);
    const logs = await this.prisma.progressLog.findMany({
      where: { clientId: resolvedClientId },
      orderBy: { logDate: "asc" },
    });
    return logs.map(toProgressLog);
  }

  // Erişim denetimi ve KVKK erişim kaydı: kimin hangi danışanın verisine bakabileceği tek yerde.
  private async resolveClientId(userId: string, role: Role, clientId?: string): Promise<string> {
    let resolvedClientId: string;

    if (role === "CLIENT") {
      const profile = await this.prisma.clientProfile.findUnique({ where: { userId } });
      if (!profile) {
        throw new ClientProfileNotFoundError();
      }
      resolvedClientId = profile.id;
    } else if (role === "DIETITIAN") {
      if (!clientId) {
        throw new MissingClientIdError();
      }
      const dietitianProfile = await this.prisma.dietitianProfile.findUnique({ where: { userId } });
      if (!dietitianProfile) {
        throw new DietitianProfileNotFoundError();
      }
      const link = await this.prisma.clientDietitianLink.findFirst({
        where: { dietitianId: dietitianProfile.id, clientId, status: "ACTIVE" },
      });
      if (!link) {
        throw new ProgressAccessDeniedError();
      }
      resolvedClientId = clientId;
      await this.accessLog?.record({ userId, role }, clientId, "PROGRESS");
    } else {
      throw new ProgressAccessDeniedError();
    }
    return resolvedClientId;
  }
}
