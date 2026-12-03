import { Injectable, Logger } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@fit-sihirbaz/db";
import {
  ACCOUNT_DELETION_GRACE_DAYS,
  type AccountDeletionStatus,
  type AccountExport,
  type DeletionBlocker,
  type DeletionPreflight,
} from "@fit-sihirbaz/shared";
import { PrismaService } from "../prisma/prisma.service";
import { AccessLogService } from "../access-log/access-log.service";
import { computeBalance } from "../appointments/session-balance";
import {
  AccountNotFoundError,
  AdminAccountDeletionError,
  DeletionBlockedError,
  InvalidPasswordError,
} from "./account.errors";
import { deleteUploadedFiles } from "./upload-files";

const DAY_MS = 86_400_000;
const ANONYMIZED_NAME = "Silinmiş Kullanıcı";

function toStatus(user: { deletionRequestedAt: Date | null; deletionScheduledFor: Date | null }): AccountDeletionStatus {
  return {
    deletionRequestedAt: user.deletionRequestedAt ? user.deletionRequestedAt.toISOString() : null,
    deletionScheduledFor: user.deletionScheduledFor ? user.deletionScheduledFor.toISOString() : null,
  };
}

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  // accessLog opsiyoneldir: birim testlerde verilmeden de kurulabilir.
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessLog?: AccessLogService,
  ) {}

  async getStatus(userId: string): Promise<AccountDeletionStatus> {
    return toStatus(await this.getUser(userId));
  }

  // Diyetisyen silinebilir mi? Danışan, gelecek randevu veya kullanılmamış seans hakkı varsa
  // silme reddedilir; danışanlar mağdur olmasın diye önce bu işlerin bitirilmesi gerekir.
  async preflight(userId: string, now: Date = new Date()): Promise<DeletionPreflight> {
    const user = await this.getUser(userId);
    const blockers: DeletionBlocker[] = [];

    if (user.role === "DIETITIAN") {
      const profile = await this.prisma.dietitianProfile.findUnique({ where: { userId } });
      if (profile) {
        const [activeClients, upcoming, paidOrders] = await Promise.all([
          this.prisma.clientDietitianLink.count({ where: { dietitianId: profile.id, status: "ACTIVE" } }),
          this.prisma.appointment.count({
            where: { dietitianId: profile.id, status: "SCHEDULED", scheduledAt: { gte: now } },
          }),
          this.prisma.order.findMany({
            where: { dietitianId: profile.id, status: "PAID" },
            include: { package: true, appointments: { where: { status: { not: "CANCELLED" } }, select: { id: true } } },
          }),
        ]);
        // Süresi dolmamış ve hakkı kalmış (veya sınırsız) paketler diyetisyenin yükümlülüğüdür.
        const openObligations = paidOrders.filter((order) => {
          const pkg = computeBalance([order], now).packages[0];
          return !pkg.expired && (pkg.remaining === null || pkg.remaining > 0);
        }).length;

        if (activeClients > 0) {
          blockers.push({
            code: "ACTIVE_CLIENTS",
            count: activeClients,
            message: `${activeClients} aktif danışanınız var; önce danışan bağlantılarını sonlandırın.`,
          });
        }
        if (upcoming > 0) {
          blockers.push({
            code: "UPCOMING_APPOINTMENTS",
            count: upcoming,
            message: `${upcoming} gelecek randevunuz var; tamamlayın veya iptal edin.`,
          });
        }
        if (openObligations > 0) {
          blockers.push({
            code: "REMAINING_SESSIONS",
            count: openObligations,
            message: `${openObligations} satılmış paketin süresi dolmadı veya seans hakkı kaldı.`,
          });
        }
      }
    }

    return { canDelete: blockers.length === 0, blockers };
  }

  // Silme isteği: parola yeniden doğrulanır, hesap bekleme süresine girer (varsayılan 30 gün).
  // Bu sürede giriş serbesttir ve vazgeçilebilir. Danışanın herkese açık vitrin izinleri hemen kalkar.
  async requestDeletion(userId: string, password: string, now: Date = new Date()): Promise<AccountDeletionStatus> {
    const user = await this.getUser(userId);
    if (user.role === "ADMIN") {
      throw new AdminAccountDeletionError();
    }
    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new InvalidPasswordError();
    }
    if (user.deletionScheduledFor) {
      return toStatus(user); // zaten bekleme sürecinde; tarih kaymaz
    }

    const preflight = await this.preflight(userId, now);
    if (!preflight.canDelete) {
      throw new DeletionBlockedError(preflight.blockers);
    }

    const scheduledFor = new Date(now.getTime() + ACCOUNT_DELETION_GRACE_DAYS * DAY_MS);
    const updated = await this.prisma.$transaction(async (tx) => {
      if (user.role === "CLIENT") {
        const client = await tx.clientProfile.findUnique({ where: { userId } });
        if (client) {
          await tx.showcaseConsent.updateMany({
            where: { clientId: client.id, revokedAt: null },
            data: { revokedAt: now },
          });
          await tx.consentRecord.updateMany({
            where: { userId, type: "SHOWCASE_PROGRESS", revokedAt: null },
            data: { revokedAt: now },
          });
        }
      }
      return tx.user.update({
        where: { id: userId },
        data: { deletionRequestedAt: now, deletionScheduledFor: scheduledFor },
      });
    });
    return toStatus(updated);
  }

  async cancelDeletion(userId: string): Promise<AccountDeletionStatus> {
    await this.getUser(userId);
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { deletionRequestedAt: null, deletionScheduledFor: null },
    });
    return toStatus(updated);
  }

  // Süresi dolan hesapları anonimleştirir (günlük iş / `pnpm db:purge-deleted` çağırır).
  // Tek hesaptaki hata diğerlerini durdurmaz.
  async purgeDue(now: Date = new Date()): Promise<number> {
    const due = await this.prisma.user.findMany({
      where: { deletionScheduledFor: { lte: now }, anonymizedAt: null },
      select: { id: true },
    });
    let done = 0;
    for (const { id } of due) {
      try {
        if (await this.anonymizeUser(id, now)) done += 1;
      } catch (error) {
        this.logger.error(`Hesap anonimleştirilemedi (userId=${id}): ${(error as Error).message}`);
      }
    }
    return done;
  }

  // Kalıcı anonimleştirme. Satır silinmez (Order/Mesaj gibi kayıtlar bağlı ve yasal saklama gerekir);
  // kişisel alanlar silinir veya anlamsız değerle değiştirilir. Rıza kayıtları (ConsentRecord)
  // KVKK kanıtı olarak kalır. Dosyalar transaction'dan sonra silinir: silinemezse veri kaybı olmaz,
  // yalnızca loglanır.
  async anonymizeUser(userId: string, now: Date = new Date()): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { clientProfile: true, dietitianProfile: true },
    });
    if (!user || user.anonymizedAt) {
      return false;
    }
    if (user.role === "ADMIN") {
      throw new AdminAccountDeletionError();
    }

    const files: Array<string | null | undefined> = [user.avatarUrl];
    const placeholderHash = await bcrypt.hash(randomBytes(32).toString("hex"), 10);

    await this.prisma.$transaction(async (tx) => {
      if (user.clientProfile) {
        const clientId = user.clientProfile.id;
        const logs = await tx.progressLog.findMany({ where: { clientId }, select: { photoUrls: true } });
        files.push(...logs.flatMap((log) => log.photoUrls));

        // Danışanın kendi ürettiği sağlık/takip verisi silinir.
        await tx.progressLog.deleteMany({ where: { clientId } });
        await tx.foodLogEntry.deleteMany({ where: { clientId } });
        await tx.waterLog.deleteMany({ where: { clientId } });
        await tx.mealItemLog.deleteMany({ where: { clientId } });
        await tx.showcaseConsent.deleteMany({ where: { clientId } });
        // Planlar, randevular, mesajlar, yorumlar ve siparişler diyetisyende/yasal kayıtta anonim kalır;
        // bağlantı kapanır, gelecekteki randevular iptal olur, görüşme bağlantıları silinir.
        await tx.clientDietitianLink.updateMany({
          where: { clientId, status: "ACTIVE" },
          data: { status: "ENDED", endedAt: now },
        });
        await tx.appointment.updateMany({
          where: { clientId, status: "SCHEDULED", scheduledAt: { gte: now } },
          data: { status: "CANCELLED" },
        });
        await tx.appointment.updateMany({ where: { clientId }, data: { meetingLink: null } });
        await tx.clientProfile.update({
          where: { id: clientId },
          data: {
            birthDate: null,
            gender: null,
            heightCm: null,
            goal: null,
            activityLevel: null,
            medicalNotes: null,
            occupation: null,
            hobbies: [],
            sports: [],
            dietaryPreferences: [],
            allergies: [],
            currentWeightKg: null,
            targetWeightKg: null,
            city: null,
            preferredSessionMode: null,
            maxBudgetTry: null,
          },
        });
      }

      if (user.dietitianProfile) {
        const dietitianId = user.dietitianProfile.id;
        files.push(...user.dietitianProfile.certificationUrls);
        await tx.package.updateMany({ where: { dietitianId }, data: { isActive: false } });
        await tx.dietPlanTemplate.deleteMany({ where: { dietitianId } });
        await tx.article.updateMany({ where: { authorId: userId }, data: { publishedAt: null } });
        await tx.dietitianProfile.update({
          where: { id: dietitianId },
          data: {
            title: null,
            bio: null,
            specialties: [],
            yearsOfExperience: null,
            licenseNumber: null,
            certificationUrls: [],
            city: null,
            payoutAccountInfo: Prisma.DbNull,
            // Pazaryerinde görünmesin.
            verificationStatus: "REJECTED",
          },
        });
      }

      // Sosyal içerik ve oturum/bildirim verisi.
      const posts = await tx.post.findMany({ where: { authorId: userId }, select: { imageUrl: true } });
      files.push(...posts.map((post) => post.imageUrl));
      await tx.postLike.deleteMany({ where: { userId } });
      await tx.postComment.deleteMany({ where: { authorId: userId } });
      await tx.post.deleteMany({ where: { authorId: userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.refreshToken.deleteMany({ where: { userId } });
      await tx.emailToken.deleteMany({ where: { userId } });

      await tx.user.update({
        where: { id: userId },
        data: {
          email: `silinmis-${userId}@deleted.invalid`,
          passwordHash: placeholderHash,
          firstName: ANONYMIZED_NAME,
          lastName: "",
          phone: null,
          avatarUrl: null,
          expoPushToken: null,
          isActive: false,
          isEmailVerified: false,
          anonymizedAt: now,
        },
      });
    });

    const failed = await deleteUploadedFiles(files);
    if (failed.length > 0) {
      this.logger.warn(`Silinemeyen dosyalar (userId=${userId}): ${failed.join(", ")}`);
    }
    return true;
  }

  // KVKK m.11: kullanıcının kendi verisinin makine okunur kopyası. Karşı tarafın kişisel verisi
  // girmez; yalnızca kullanıcının kendi kayıtları ve ilişkili plan/sipariş/randevu bilgisi döner.
  async exportData(userId: string, now: Date = new Date()): Promise<AccountExport> {
    const user = await this.getUser(userId);
    const data: Record<string, unknown> = {
      account: {
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt,
      },
      consents: await this.prisma.consentRecord.findMany({ where: { userId }, orderBy: { acceptedAt: "asc" } }),
      messagesSent: await this.prisma.message.findMany({
        where: { senderId: userId },
        select: { content: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      posts: await this.prisma.post.findMany({
        where: { authorId: userId },
        select: { content: true, imageUrl: true, createdAt: true },
      }),
    };

    const client = await this.prisma.clientProfile.findUnique({ where: { userId } });
    if (client) {
      await this.accessLog?.record({ userId, role: user.role }, client.id, "DATA_EXPORT", now);
      const [plans, progress, foodLogs, waterLogs, mealLogs, orders, appointments, reviews] = await Promise.all([
        this.prisma.dietPlan.findMany({
          where: { clientId: client.id, status: { in: ["ACTIVE", "COMPLETED"] } },
          include: {
            days: {
              orderBy: { dayNumber: "asc" },
              include: {
                meals: {
                  include: {
                    items: { include: { foodItem: { select: { name: true } }, recipe: { select: { name: true } } } },
                  },
                },
              },
            },
          },
        }),
        this.prisma.progressLog.findMany({ where: { clientId: client.id }, orderBy: { logDate: "asc" } }),
        this.prisma.foodLogEntry.findMany({ where: { clientId: client.id }, orderBy: { logDate: "asc" } }),
        this.prisma.waterLog.findMany({ where: { clientId: client.id }, orderBy: { logDate: "asc" } }),
        this.prisma.mealItemLog.findMany({ where: { clientId: client.id }, orderBy: { logDate: "asc" } }),
        this.prisma.order.findMany({
          where: { clientId: client.id },
          select: { id: true, amount: true, status: true, createdAt: true, package: { select: { title: true } } },
        }),
        this.prisma.appointment.findMany({
          where: { clientId: client.id },
          select: { scheduledAt: true, durationMinutes: true, status: true, type: true },
        }),
        this.prisma.review.findMany({
          where: { clientId: client.id },
          select: { rating: true, comment: true, createdAt: true },
        }),
      ]);
      data.clientProfile = client;
      data.dietPlans = plans;
      data.progressLogs = progress;
      data.foodLogEntries = foodLogs;
      data.waterLogs = waterLogs;
      data.mealItemLogs = mealLogs;
      data.orders = orders;
      data.appointments = appointments;
      data.reviews = reviews;
    }

    const dietitian = await this.prisma.dietitianProfile.findUnique({ where: { userId } });
    if (dietitian) {
      const [packages, orders, articles, recipes, templates] = await Promise.all([
        this.prisma.package.findMany({ where: { dietitianId: dietitian.id } }),
        this.prisma.order.findMany({
          where: { dietitianId: dietitian.id },
          select: { id: true, amount: true, dietitianPayoutAmount: true, status: true, createdAt: true },
        }),
        this.prisma.article.findMany({ where: { authorId: userId } }),
        this.prisma.recipe.findMany({ where: { createdByUserId: userId } }),
        this.prisma.dietPlanTemplate.findMany({
          where: { dietitianId: dietitian.id },
          select: { name: true, description: true, createdAt: true },
        }),
      ]);
      data.dietitianProfile = dietitian;
      data.packages = packages;
      data.orders = orders;
      data.articles = articles;
      data.recipes = recipes;
      data.dietPlanTemplates = templates;
    }

    // Prisma Decimal/Date değerlerini düz JSON'a çevirir.
    return { generatedAt: now.toISOString(), data: JSON.parse(JSON.stringify(data)) as Record<string, unknown> };
  }

  private async getUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.anonymizedAt) {
      throw new AccountNotFoundError();
    }
    return user;
  }
}
