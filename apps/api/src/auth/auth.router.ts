import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import {
  AckResponseSchema,
  AuthResponseSchema,
  AuthTokensSchema,
  LoginInputSchema,
  MeResponseSchema,
  RefreshInputSchema,
  RegisterInputSchema,
  RequestPasswordResetInputSchema,
  ResetPasswordInputSchema,
  VerifyEmailInputSchema,
} from "@dietisy/shared";
import type { Context } from "../trpc/context";
import { protectedProcedure, publicProcedure, router } from "../trpc/trpc";
import {
  createIpRateLimitMiddleware,
  EMAIL_TOKEN_RATE_LIMIT,
  LOGIN_RATE_LIMIT,
  PASSWORD_RESET_EMAIL_RATE_LIMIT,
  PASSWORD_RESET_RATE_LIMIT,
  RATE_LIMIT_MESSAGE,
  REGISTER_RATE_LIMIT,
  RESEND_VERIFICATION_RATE_LIMIT,
} from "../trpc/rate-limit.middleware";
import type { RateLimiterService } from "../rate-limit/rate-limiter.service";
import type { AuthService } from "./auth.service";
import {
  AccountInactiveError,
  EmailAlreadyExistsError,
  EmailAlreadyVerifiedError,
  InvalidCredentialsError,
  InvalidEmailTokenError,
  InvalidRefreshTokenError,
} from "./auth.errors";

const REFRESH_COOKIE_NAME = "refresh_token";
const REFRESH_COOKIE_PATH = "/trpc";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const IS_PRODUCTION = process.env.NODE_ENV === "production";

function setRefreshCookie(res: Context["res"], refreshToken: string): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    // Prod'da web (dietisy.com) ve API (api.dietisy.com) ayrı alt alan adlarında çalışıyor.
    // Aynı site sayılırlar ama "none" (secure gerektirir, prod'da zaten açık) farklı alan adlı
    // kurulumlarda (ör. önizleme ortamları) da cookie gönderilmesini garanti eder.
    // Yerelde web+api aynı host (localhost farklı portlar) olduğundan "lax" yeterli.
    sameSite: IS_PRODUCTION ? "none" : "lax",
    maxAge: THIRTY_DAYS_MS,
    path: REFRESH_COOKIE_PATH,
  });
}

function clearRefreshCookie(res: Context["res"]): void {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_PATH });
}

export function createAuthRouter(authService: AuthService, rateLimiter: RateLimiterService) {
  return router({
    register: publicProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "auth.register", ...REGISTER_RATE_LIMIT }))
      .input(RegisterInputSchema)
      .output(AuthResponseSchema)
      .mutation(async ({ input, ctx }) => {
        try {
          const result = await authService.register(input);
          setRefreshCookie(ctx.res, result.tokens.refreshToken);
          return result;
        } catch (error) {
          if (error instanceof EmailAlreadyExistsError) {
            throw new TRPCError({ code: "CONFLICT", message: "Bu e-posta ile zaten bir hesap var" });
          }
          throw error;
        }
      }),

    login: publicProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "auth.login", ...LOGIN_RATE_LIMIT }))
      .input(LoginInputSchema)
      .output(AuthResponseSchema)
      .mutation(async ({ input, ctx }) => {
        try {
          const result = await authService.login(input);
          setRefreshCookie(ctx.res, result.tokens.refreshToken);
          return result;
        } catch (error) {
          if (error instanceof InvalidCredentialsError || error instanceof AccountInactiveError) {
            throw new TRPCError({ code: "UNAUTHORIZED", message: "E-posta veya şifre hatalı" });
          }
          throw error;
        }
      }),

    refresh: publicProcedure
      .input(RefreshInputSchema)
      .output(AuthTokensSchema)
      .mutation(async ({ input, ctx }) => {
        const refreshToken = input.refreshToken ?? ctx.req.cookies?.[REFRESH_COOKIE_NAME];
        if (!refreshToken) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Refresh token bulunamadı" });
        }
        try {
          const tokens = await authService.refresh(refreshToken);
          setRefreshCookie(ctx.res, tokens.refreshToken);
          return tokens;
        } catch (error) {
          if (error instanceof InvalidRefreshTokenError) {
            throw new TRPCError({ code: "UNAUTHORIZED", message: "Oturum süresi dolmuş, tekrar giriş yapın" });
          }
          throw error;
        }
      }),

    logout: protectedProcedure.mutation(async ({ ctx }) => {
      // Cookie'deki refresh token biliniyorsa sadece o oturum, bilinmiyorsa (mobil) kullanıcının
      // tüm oturumları sunucu tarafında iptal edilir.
      await authService.logout(ctx.user.id, ctx.req.cookies?.[REFRESH_COOKIE_NAME]);
      clearRefreshCookie(ctx.res);
      return { success: true };
    }),

    me: protectedProcedure.output(MeResponseSchema).query(({ ctx }) => {
      return authService.me(ctx.user.id);
    }),

    requestPasswordReset: publicProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "auth.password-reset", ...PASSWORD_RESET_RATE_LIMIT }))
      .input(RequestPasswordResetInputSchema)
      .output(AckResponseSchema)
      .mutation(async ({ input }) => {
        // Aynı adrese art arda istek gelirse sessizce başarılı dönülür (hesap varlığı sızmasın).
        // Adres Redis anahtarında açık durmasın diye özetlenir.
        const emailHash = createHash("sha256").update(input.email.trim().toLowerCase()).digest("hex");
        const { max, windowSec } = PASSWORD_RESET_EMAIL_RATE_LIMIT;
        if (await rateLimiter.isAllowed(`ratelimit:auth.password-reset-email:${emailHash}`, max, windowSec)) {
          await authService.requestPasswordReset(input.email);
        }
        return { success: true };
      }),

    resetPassword: publicProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "auth.reset-password", ...EMAIL_TOKEN_RATE_LIMIT }))
      .input(ResetPasswordInputSchema)
      .output(AckResponseSchema)
      .mutation(async ({ input }) => {
        try {
          await authService.resetPassword(input.token, input.password);
          return { success: true };
        } catch (error) {
          if (error instanceof InvalidEmailTokenError) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Bağlantı geçersiz veya süresi dolmuş" });
          }
          throw error;
        }
      }),

    verifyEmail: publicProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "auth.verify-email", ...EMAIL_TOKEN_RATE_LIMIT }))
      .input(VerifyEmailInputSchema)
      .output(AckResponseSchema)
      .mutation(async ({ input }) => {
        try {
          await authService.verifyEmail(input.token);
          return { success: true };
        } catch (error) {
          if (error instanceof InvalidEmailTokenError) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Bağlantı geçersiz veya süresi dolmuş" });
          }
          throw error;
        }
      }),

    resendVerificationEmail: protectedProcedure.output(AckResponseSchema).mutation(async ({ ctx }) => {
      const { max, windowSec } = RESEND_VERIFICATION_RATE_LIMIT;
      if (!(await rateLimiter.isAllowed(`ratelimit:auth.resend-verification:${ctx.user.id}`, max, windowSec))) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: RATE_LIMIT_MESSAGE });
      }
      try {
        await authService.sendVerificationEmail(ctx.user.id);
        return { success: true };
      } catch (error) {
        if (error instanceof EmailAlreadyVerifiedError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "E-posta zaten doğrulanmış" });
        }
        throw error;
      }
    }),
  });
}
