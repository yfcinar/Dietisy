import { Injectable, Logger } from "@nestjs/common";
import {
  ACCESS_LOG_RETENTION_YEARS,
  type AccessLogEntry,
  type DataAccessResource,
  type Role,
} from "@fit-sihirbaz/shared";
import { PrismaService } from "../prisma/prisma.service";

// Aynı kişinin aynı danışanın aynı verisine kısa sürede tekrar bakması tek kayıt sayılır
// (bir sayfa yenilemesi log'u şişirmesin).
export const ACCESS_LOG_DEDUPE_MS = 10 * 60 * 1000;
const ADMIN_LABEL = "Yönetici";

// KVKK: danışanın sağlık verisine (diyetisyen/yönetici) erişimin kaydı. Kayıt yazımı "best effort"tir:
// log yazılamaması asıl işlemi (okuma) engellemez, yalnızca uyarı olarak loglanır.
@Injectable()
export class AccessLogService {
  private readonly logger = new Logger(AccessLogService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(
    actor: { userId: string; role: Role },
    subjectClientId: string,
    resource: DataAccessResource,
    now: Date = new Date(),
  ): Promise<void> {
    try {
      const recent = await this.prisma.dataAccessLog.findFirst({
        where: {
          actorUserId: actor.userId,
          subjectClientId,
          resource,
          createdAt: { gte: new Date(now.getTime() - ACCESS_LOG_DEDUPE_MS) },
        },
        select: { id: true },
      });
      if (recent) {
        return;
      }
      await this.prisma.dataAccessLog.create({
        data: { actorUserId: actor.userId, actorRole: actor.role, subjectClientId, resource, createdAt: now },
      });
    } catch (error) {
      this.logger.warn(`Erişim kaydı yazılamadı (resource=${resource}): ${(error as Error).message}`);
    }
  }

  // Danışanın kendi verisine kimlerin ne zaman baktığı (en yeni önce).
  async listForClientUser(clientUserId: string, limit = 100): Promise<AccessLogEntry[]> {
    const client = await this.prisma.clientProfile.findUnique({ where: { userId: clientUserId } });
    if (!client) {
      return [];
    }
    const rows = await this.prisma.dataAccessLog.findMany({
      where: { subjectClientId: client.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    const actorIds = [...new Set(rows.map((row) => row.actorUserId))];
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, firstName: true, lastName: true },
        })
      : [];
    const names = new Map(actors.map((actor) => [actor.id, `${actor.firstName} ${actor.lastName}`.trim()]));

    return rows.map((row) => ({
      id: row.id,
      actorName: row.actorRole === "ADMIN" ? ADMIN_LABEL : (names.get(row.actorUserId) ?? "Silinmiş Kullanıcı"),
      actorRole: row.actorRole,
      resource: row.resource,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  // Saklama süresi (2 yıl) dolan kayıtları siler; günlük iş çağırır.
  async purgeExpired(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now);
    cutoff.setFullYear(cutoff.getFullYear() - ACCESS_LOG_RETENTION_YEARS);
    const result = await this.prisma.dataAccessLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
    return result.count;
  }
}
