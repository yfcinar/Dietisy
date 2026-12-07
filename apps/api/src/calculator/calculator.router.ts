import { BmrCalculatorInputSchema, BmrCalculatorResultSchema } from "@dietisy/shared";
import { publicProcedure, router } from "../trpc/trpc";
import { createIpRateLimitMiddleware } from "../trpc/rate-limit.middleware";
import type { RateLimiterService } from "../rate-limit/rate-limiter.service";
import { calculateBmr } from "./calculator";

// Herkese açık hesaplayıcı: IP başına 10 dakikada 60 istek (otomatik tarama/kötüye kullanıma karşı).
const CALCULATOR_RATE_LIMIT = { max: 60, windowSec: 10 * 60 };

export function createCalculatorRouter(rateLimiter: RateLimiterService) {
  return router({
    bmr: publicProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "calculator.bmr", ...CALCULATOR_RATE_LIMIT }))
      .input(BmrCalculatorInputSchema)
      .output(BmrCalculatorResultSchema)
      .query(({ input }) => calculateBmr(input)),
  });
}
