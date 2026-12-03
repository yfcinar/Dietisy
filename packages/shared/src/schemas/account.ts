import { z } from "zod";
import { RoleSchema } from "./user";

// Hesap silme bekleme süresi (gün): istekten sonra bu süre içinde vazgeçilebilir, süre dolunca
// hesap kalıcı olarak anonimleştirilir.
export const ACCOUNT_DELETION_GRACE_DAYS = 30;

// Erişim kayıtları bu süreden sonra silinir (yıl).
export const ACCESS_LOG_RETENTION_YEARS = 2;

export const RequestAccountDeletionInputSchema = z.object({
  // Silme geri alınamaz hale gelen bir işlemin başlangıcı: parola yeniden doğrulanır.
  password: z.string().min(1, "Şifre zorunlu").max(72),
});
export type RequestAccountDeletionInput = z.infer<typeof RequestAccountDeletionInputSchema>;

export const AccountDeletionStatusSchema = z.object({
  deletionRequestedAt: z.string().nullable(),
  deletionScheduledFor: z.string().nullable(),
});
export type AccountDeletionStatus = z.infer<typeof AccountDeletionStatusSchema>;

// Diyetisyen silinemiyorsa nedenleri (danışan mağdur olmasın diye önce işlerin bitmesi gerekir).
export const DeletionBlockerCodeSchema = z.enum(["ACTIVE_CLIENTS", "UPCOMING_APPOINTMENTS", "REMAINING_SESSIONS"]);
export type DeletionBlockerCode = z.infer<typeof DeletionBlockerCodeSchema>;

export const DeletionBlockerSchema = z.object({
  code: DeletionBlockerCodeSchema,
  count: z.number().int(),
  message: z.string(),
});
export type DeletionBlocker = z.infer<typeof DeletionBlockerSchema>;

export const DeletionPreflightSchema = z.object({
  canDelete: z.boolean(),
  blockers: z.array(DeletionBlockerSchema),
});
export type DeletionPreflight = z.infer<typeof DeletionPreflightSchema>;

export const DataAccessResourceSchema = z.enum([
  "CLIENT_PROFILE",
  "DIET_PLAN",
  "TRACKING",
  "PROGRESS",
  "DAY_COMMENT",
  "DATA_EXPORT",
]);
export type DataAccessResource = z.infer<typeof DataAccessResourceSchema>;

export const DATA_ACCESS_RESOURCE_LABELS: Record<DataAccessResource, string> = {
  CLIENT_PROFILE: "Profil ve sağlık bilgileri",
  DIET_PLAN: "Diyet planı",
  TRACKING: "Günlük yemek ve su takibi",
  PROGRESS: "Kilo ve ölçüm geçmişi",
  DAY_COMMENT: "Günlük yorumlar",
  DATA_EXPORT: "Verilerinizi dışa aktarma",
};

export const AccessLogEntrySchema = z.object({
  id: z.string().uuid(),
  actorName: z.string(),
  actorRole: RoleSchema,
  resource: DataAccessResourceSchema,
  createdAt: z.string(),
});
export type AccessLogEntry = z.infer<typeof AccessLogEntrySchema>;

// Veri indirme çıktısı: serbest biçimli JSON (bölümler role göre değişir).
export const AccountExportSchema = z.object({
  generatedAt: z.string(),
  data: z.record(z.string(), z.unknown()),
});
export type AccountExport = z.infer<typeof AccountExportSchema>;
