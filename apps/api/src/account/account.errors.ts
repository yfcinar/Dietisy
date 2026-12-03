import type { DeletionBlocker } from "@fit-sihirbaz/shared";

export class AccountNotFoundError extends Error {}
export class InvalidPasswordError extends Error {}
export class AdminAccountDeletionError extends Error {}
export class DietitianProfileMissingError extends Error {}

// Diyetisyen silinemiyor: aktif danışan, gelecek randevu veya kullanılmamış seans hakkı var.
export class DeletionBlockedError extends Error {
  constructor(readonly blockers: DeletionBlocker[]) {
    super("Hesap silinemiyor");
  }
}
