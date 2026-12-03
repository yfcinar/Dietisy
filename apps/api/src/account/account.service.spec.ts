import bcrypt from "bcryptjs";
import type { PrismaService } from "../prisma/prisma.service";
import { AccountService } from "./account.service";
import {
  AccountNotFoundError,
  AdminAccountDeletionError,
  DeletionBlockedError,
  InvalidPasswordError,
} from "./account.errors";
import * as uploadFiles from "./upload-files";

jest.mock("./upload-files", () => ({
  ...jest.requireActual("./upload-files"),
  deleteUploadedFiles: jest.fn().mockResolvedValue([]),
}));

const NOW = new Date("2026-12-10T10:00:00Z");
const DAY_MS = 86_400_000;
const PASSWORD = "Demo1234";

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    email: "elif@example.com",
    passwordHash: bcrypt.hashSync(PASSWORD, 4),
    role: "CLIENT",
    firstName: "Elif",
    lastName: "Şahin",
    phone: "+905550000000",
    avatarUrl: "/uploads/avatars/a.jpg",
    isEmailVerified: true,
    isActive: true,
    createdAt: new Date("2026-01-01"),
    deletionRequestedAt: null,
    deletionScheduledFor: null,
    anonymizedAt: null,
    ...overrides,
  };
}

// Her tablo için yalnızca izin verilen metotlar tanımlanır: testin dokunmaması gereken bir tabloya
// (ör. order, consentRecord) yazılırsa "x is not a function" ile test kırılır.
function buildTx() {
  return {
    progressLog: { findMany: jest.fn().mockResolvedValue([{ photoUrls: ["/uploads/progress/p1.jpg"] }]), deleteMany: jest.fn() },
    foodLogEntry: { deleteMany: jest.fn() },
    waterLog: { deleteMany: jest.fn() },
    mealItemLog: { deleteMany: jest.fn() },
    showcaseConsent: { deleteMany: jest.fn(), updateMany: jest.fn() },
    consentRecord: { updateMany: jest.fn() },
    clientDietitianLink: { updateMany: jest.fn() },
    appointment: { updateMany: jest.fn() },
    clientProfile: { findUnique: jest.fn().mockResolvedValue({ id: "client-1" }), update: jest.fn() },
    dietitianProfile: { update: jest.fn() },
    package: { updateMany: jest.fn() },
    dietPlanTemplate: { deleteMany: jest.fn() },
    article: { updateMany: jest.fn() },
    post: { findMany: jest.fn().mockResolvedValue([{ imageUrl: "/uploads/posts/x.jpg" }]), deleteMany: jest.fn() },
    postLike: { deleteMany: jest.fn() },
    postComment: { deleteMany: jest.fn() },
    notification: { deleteMany: jest.fn() },
    refreshToken: { deleteMany: jest.fn() },
    emailToken: { deleteMany: jest.fn() },
    user: { update: jest.fn().mockImplementation(async ({ data }: any) => ({ ...userRow(), ...data })) },
  };
}

describe("AccountService", () => {
  let prisma: any;
  let tx: ReturnType<typeof buildTx>;
  let service: AccountService;

  beforeEach(() => {
    jest.clearAllMocks();
    tx = buildTx();
    prisma = {
      user: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
      clientProfile: { findUnique: jest.fn() },
      dietitianProfile: { findUnique: jest.fn() },
      clientDietitianLink: { count: jest.fn().mockResolvedValue(0) },
      appointment: { count: jest.fn().mockResolvedValue(0) },
      order: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn().mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx)),
    };
    service = new AccountService(prisma as PrismaService);
  });

  describe("requestDeletion", () => {
    it("yanlış parolayı reddeder ve hiçbir şey değiştirmez", async () => {
      prisma.user.findUnique.mockResolvedValue(userRow());
      await expect(service.requestDeletion("user-1", "yanlis", NOW)).rejects.toBeInstanceOf(InvalidPasswordError);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("yönetici hesabının silinmesini reddeder", async () => {
      prisma.user.findUnique.mockResolvedValue(userRow({ role: "ADMIN" }));
      await expect(service.requestDeletion("user-1", PASSWORD, NOW)).rejects.toBeInstanceOf(AdminAccountDeletionError);
    });

    it("danışan için 30 gün sonrasına planlar ve vitrin izinlerini hemen geri çeker", async () => {
      prisma.user.findUnique.mockResolvedValue(userRow());

      const status = await service.requestDeletion("user-1", PASSWORD, NOW);

      expect(status.deletionScheduledFor).toBe(new Date(NOW.getTime() + 30 * DAY_MS).toISOString());
      expect(tx.showcaseConsent.updateMany).toHaveBeenCalledWith({
        where: { clientId: "client-1", revokedAt: null },
        data: { revokedAt: NOW },
      });
      expect(tx.consentRecord.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ type: "SHOWCASE_PROGRESS" }) }),
      );
    });

    it("zaten bekleme sürecindeyse tarihi kaydırmaz", async () => {
      const scheduled = new Date("2026-12-20T00:00:00Z");
      prisma.user.findUnique.mockResolvedValue(userRow({ deletionRequestedAt: NOW, deletionScheduledFor: scheduled }));
      const status = await service.requestDeletion("user-1", PASSWORD, NOW);
      expect(status.deletionScheduledFor).toBe(scheduled.toISOString());
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("aktif danışanı olan diyetisyeni engeller ve nedenleri taşır", async () => {
      prisma.user.findUnique.mockResolvedValue(userRow({ role: "DIETITIAN" }));
      prisma.dietitianProfile.findUnique.mockResolvedValue({ id: "dietitian-1" });
      prisma.clientDietitianLink.count.mockResolvedValue(2);
      prisma.appointment.count.mockResolvedValue(1);

      const error = await service.requestDeletion("user-1", PASSWORD, NOW).catch((e) => e);

      expect(error).toBeInstanceOf(DeletionBlockedError);
      expect((error as DeletionBlockedError).blockers.map((b) => b.code)).toEqual(["ACTIVE_CLIENTS", "UPCOMING_APPOINTMENTS"]);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe("preflight", () => {
    it("süresi dolmamış, seansı kalmış ödenmiş paketi engel sayar; dolmuş ve tükenmişi saymaz", async () => {
      prisma.user.findUnique.mockResolvedValue(userRow({ role: "DIETITIAN" }));
      prisma.dietitianProfile.findUnique.mockResolvedValue({ id: "dietitian-1" });
      const order = (daysAgo: number, sessionCount: number | null, used: number) => ({
        id: `o-${daysAgo}-${used}`,
        createdAt: new Date(NOW.getTime() - daysAgo * DAY_MS),
        package: { title: "P", durationDays: 30, sessionCount, sessionMode: "BOTH" },
        appointments: Array.from({ length: used }, (_, i) => ({ id: `a${i}` })),
      });
      prisma.order.findMany.mockResolvedValue([
        order(5, 4, 1), // açık: 3 seans kaldı
        order(5, 4, 4), // seans tükenmiş
        order(60, 4, 0), // süresi dolmuş
        order(5, null, 0), // sınırsız seans, süresi dolmamış → açık
      ]);

      const result = await service.preflight("user-1", NOW);

      expect(result.canDelete).toBe(false);
      expect(result.blockers).toEqual([expect.objectContaining({ code: "REMAINING_SESSIONS", count: 2 })]);
    });

    it("danışan için engel yoktur", async () => {
      prisma.user.findUnique.mockResolvedValue(userRow());
      expect(await service.preflight("user-1", NOW)).toEqual({ canDelete: true, blockers: [] });
    });
  });

  describe("cancelDeletion", () => {
    it("bekleme tarihlerini temizler", async () => {
      prisma.user.findUnique.mockResolvedValue(userRow({ deletionRequestedAt: NOW, deletionScheduledFor: NOW }));
      prisma.user.update.mockResolvedValue(userRow());
      const status = await service.cancelDeletion("user-1");
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: "user-1" },
        data: { deletionRequestedAt: null, deletionScheduledFor: null },
      });
      expect(status).toEqual({ deletionRequestedAt: null, deletionScheduledFor: null });
    });

    it("anonimleşmiş hesapta bulunamadı hatası verir", async () => {
      prisma.user.findUnique.mockResolvedValue(userRow({ anonymizedAt: NOW }));
      await expect(service.cancelDeletion("user-1")).rejects.toBeInstanceOf(AccountNotFoundError);
    });
  });

  describe("anonymizeUser", () => {
    it("danışan: sağlık verisini siler, kimliği anonimleştirir; sipariş ve rıza kaydına dokunmaz", async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...userRow(),
        clientProfile: { id: "client-1" },
        dietitianProfile: null,
      });

      const result = await service.anonymizeUser("user-1", NOW);

      expect(result).toBe(true);
      for (const table of [tx.progressLog, tx.foodLogEntry, tx.waterLog, tx.mealItemLog, tx.showcaseConsent]) {
        expect(table.deleteMany).toHaveBeenCalledWith({ where: { clientId: "client-1" } });
      }
      expect(tx.clientDietitianLink.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: "ENDED", endedAt: NOW } }),
      );
      expect(tx.appointment.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: "CANCELLED" } }),
      );
      expect(tx.clientProfile.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "client-1" },
          data: expect.objectContaining({ medicalNotes: null, birthDate: null, allergies: [], city: null }),
        }),
      );
      const userUpdate = tx.user.update.mock.calls[0][0];
      expect(userUpdate.data).toMatchObject({
        email: "silinmis-user-1@deleted.invalid",
        firstName: "Silinmiş Kullanıcı",
        lastName: "",
        phone: null,
        avatarUrl: null,
        isActive: false,
        anonymizedAt: NOW,
      });
      expect(userUpdate.data.passwordHash).not.toBe(userRow().passwordHash);
      // Oturumlar ve bildirimler silinir.
      expect(tx.refreshToken.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
      expect(tx.notification.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
      // Diske yazılmış dosyalar (avatar + ilerleme fotoğrafı + gönderi görseli) silinmek üzere iletilir.
      expect(uploadFiles.deleteUploadedFiles).toHaveBeenCalledWith(
        expect.arrayContaining(["/uploads/avatars/a.jpg", "/uploads/progress/p1.jpg", "/uploads/posts/x.jpg"]),
      );
    });

    it("diyetisyen: profil alanlarını temizler, paketleri kapatır, makaleleri yayından kaldırır", async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...userRow({ role: "DIETITIAN" }),
        clientProfile: null,
        dietitianProfile: { id: "dietitian-1", certificationUrls: ["/uploads/certifications/c.pdf"] },
      });

      await service.anonymizeUser("user-1", NOW);

      expect(tx.package.updateMany).toHaveBeenCalledWith({ where: { dietitianId: "dietitian-1" }, data: { isActive: false } });
      expect(tx.dietPlanTemplate.deleteMany).toHaveBeenCalledWith({ where: { dietitianId: "dietitian-1" } });
      expect(tx.article.updateMany).toHaveBeenCalledWith({ where: { authorId: "user-1" }, data: { publishedAt: null } });
      expect(tx.dietitianProfile.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ licenseNumber: null, bio: null, certificationUrls: [], verificationStatus: "REJECTED" }),
        }),
      );
      expect(uploadFiles.deleteUploadedFiles).toHaveBeenCalledWith(expect.arrayContaining(["/uploads/certifications/c.pdf"]));
    });

    it("zaten anonim hesapta hiçbir şey yapmaz; yönetici hesabını reddeder", async () => {
      prisma.user.findUnique.mockResolvedValue({ ...userRow({ anonymizedAt: NOW }), clientProfile: null, dietitianProfile: null });
      expect(await service.anonymizeUser("user-1", NOW)).toBe(false);
      expect(prisma.$transaction).not.toHaveBeenCalled();

      prisma.user.findUnique.mockResolvedValue({ ...userRow({ role: "ADMIN" }), clientProfile: null, dietitianProfile: null });
      await expect(service.anonymizeUser("user-1", NOW)).rejects.toBeInstanceOf(AdminAccountDeletionError);
    });

    it("dosya silinemese de hata fırlatmaz (veritabanı işlemi tamamlanmıştır)", async () => {
      (uploadFiles.deleteUploadedFiles as jest.Mock).mockResolvedValueOnce(["/uploads/avatars/a.jpg"]);
      prisma.user.findUnique.mockResolvedValue({ ...userRow(), clientProfile: null, dietitianProfile: null });
      await expect(service.anonymizeUser("user-1", NOW)).resolves.toBe(true);
    });
  });

  describe("purgeDue", () => {
    it("süresi dolanları işler; biri hata verse de diğerlerine devam eder", async () => {
      prisma.user.findMany.mockResolvedValue([{ id: "u1" }, { id: "u2" }, { id: "u3" }]);
      const spy = jest
        .spyOn(service, "anonymizeUser")
        .mockResolvedValueOnce(true)
        .mockRejectedValueOnce(new Error("boom"))
        .mockResolvedValueOnce(true);

      const done = await service.purgeDue(NOW);

      expect(done).toBe(2);
      expect(spy).toHaveBeenCalledTimes(3);
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { deletionScheduledFor: { lte: NOW }, anonymizedAt: null } }),
      );
    });
  });
});
