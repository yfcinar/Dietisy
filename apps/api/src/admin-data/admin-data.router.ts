import { z } from "zod";
import {
  AdminDataExportInputSchema,
  AdminDataExportResultSchema,
  AdminDataListInputSchema,
  AdminDataPageSchema,
  AdminDatasetInfoSchema,
} from "@dietisy/shared";
import { adminProcedure, router } from "../trpc/trpc";
import { createIpRateLimitMiddleware } from "../trpc/rate-limit.middleware";
import type { RateLimiterService } from "../rate-limit/rate-limiter.service";
import type { AdminDataService } from "./admin-data.service";

// Dışa aktarma ağır bir işlemdir: yönetici başına dakikada 10 (IP bazlı).
const EXPORT_RATE_LIMIT = { max: 10, windowSec: 60 };

export function createAdminDataRouter(service: AdminDataService, rateLimiter: RateLimiterService) {
  return router({
    datasets: adminProcedure.output(z.array(AdminDatasetInfoSchema)).query(() => service.listDatasets()),

    list: adminProcedure
      .input(AdminDataListInputSchema)
      .output(AdminDataPageSchema)
      .query(({ ctx, input }) => service.list(ctx.user.id, input)),

    exportCsv: adminProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "admin.data.export", ...EXPORT_RATE_LIMIT }))
      .input(AdminDataExportInputSchema)
      .output(AdminDataExportResultSchema)
      .mutation(({ ctx, input }) => service.exportCsv(ctx.user.id, input)),
  });
}
