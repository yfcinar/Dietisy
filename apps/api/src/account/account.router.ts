import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  AccessLogEntrySchema,
  AccountDeletionStatusSchema,
  AccountExportSchema,
  DeletionPreflightSchema,
  RequestAccountDeletionInputSchema,
} from "@fit-sihirbaz/shared";
import { clientProcedure, protectedProcedure, router } from "../trpc/trpc";
import { createIpRateLimitMiddleware } from "../trpc/rate-limit.middleware";
import type { RateLimiterService } from "../rate-limit/rate-limiter.service";
import type { AccessLogService } from "../access-log/access-log.service";
import type { AccountService } from "./account.service";
import {
  AccountNotFoundError,
  AdminAccountDeletionError,
  DeletionBlockedError,
  InvalidPasswordError,
} from "./account.errors";

// Parola doğrulaması içeren silme isteği ve ağır dışa aktarma, IP başına sınırlandırılır.
const DELETION_RATE_LIMIT = { max: 5, windowSec: 15 * 60 };
const EXPORT_RATE_LIMIT = { max: 5, windowSec: 60 * 60 };

function mapAccountError(error: unknown): never {
  if (error instanceof AccountNotFoundError) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Hesap bulunamadı" });
  }
  // UNAUTHORIZED kullanılmaz: web istemcisi onu "oturum bitti" sayıp çıkış yaptırabilir.
  if (error instanceof InvalidPasswordError) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Şifre hatalı" });
  }
  if (error instanceof AdminAccountDeletionError) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Yönetici hesabı buradan silinemez" });
  }
  if (error instanceof DeletionBlockedError) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: `Hesabınız şu an silinemiyor: ${error.blockers.map((b) => b.message).join(" ")}`,
    });
  }
  throw error;
}

export function createAccountRouter(service: AccountService, accessLog: AccessLogService, rateLimiter: RateLimiterService) {
  return router({
    deletionStatus: protectedProcedure.output(AccountDeletionStatusSchema).query(async ({ ctx }) => {
      try {
        return await service.getStatus(ctx.user.id);
      } catch (error) {
        mapAccountError(error);
      }
    }),

    deletionPreflight: protectedProcedure.output(DeletionPreflightSchema).query(async ({ ctx }) => {
      try {
        return await service.preflight(ctx.user.id);
      } catch (error) {
        mapAccountError(error);
      }
    }),

    requestDeletion: protectedProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "account.deletion", ...DELETION_RATE_LIMIT }))
      .input(RequestAccountDeletionInputSchema)
      .output(AccountDeletionStatusSchema)
      .mutation(async ({ ctx, input }) => {
        try {
          return await service.requestDeletion(ctx.user.id, input.password);
        } catch (error) {
          mapAccountError(error);
        }
      }),

    cancelDeletion: protectedProcedure.output(AccountDeletionStatusSchema).mutation(async ({ ctx }) => {
      try {
        return await service.cancelDeletion(ctx.user.id);
      } catch (error) {
        mapAccountError(error);
      }
    }),

    exportData: protectedProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "account.export", ...EXPORT_RATE_LIMIT }))
      .output(AccountExportSchema)
      .mutation(async ({ ctx }) => {
        try {
          return await service.exportData(ctx.user.id);
        } catch (error) {
          mapAccountError(error);
        }
      }),

    // Danışan: verisine kimlerin ne zaman baktığı.
    myAccessLog: clientProcedure.output(z.array(AccessLogEntrySchema)).query(async ({ ctx }) => {
      return accessLog.listForClientUser(ctx.user.id);
    }),
  });
}
