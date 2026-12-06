import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  ContactMessageSchema,
  ListContactMessagesInputSchema,
  SendContactMessageInputSchema,
  SetContactHandledInputSchema,
} from "@fit-sihirbaz/shared";
import { adminProcedure, publicProcedure, router } from "../trpc/trpc";
import { createIpRateLimitMiddleware } from "../trpc/rate-limit.middleware";
import type { RateLimiterService } from "../rate-limit/rate-limiter.service";
import type { ContactService } from "./contact.service";
import { ContactMessageNotFoundError } from "./contact.errors";

// Herkese açık form: IP başına saatte 5 mesaj (spam/otomatik gönderime karşı).
const CONTACT_RATE_LIMIT = { max: 5, windowSec: 60 * 60 };

export function createContactRouter(service: ContactService, rateLimiter: RateLimiterService) {
  return router({
    send: publicProcedure
      .use(createIpRateLimitMiddleware(rateLimiter, { name: "contact.send", ...CONTACT_RATE_LIMIT }))
      .input(SendContactMessageInputSchema)
      .output(z.object({ success: z.literal(true) }))
      .mutation(({ input }) => service.send(input)),
  });
}

export function createAdminContactRouter(service: ContactService) {
  return router({
    list: adminProcedure
      .input(ListContactMessagesInputSchema)
      .output(z.array(ContactMessageSchema))
      .query(({ input }) => service.list(input)),

    setHandled: adminProcedure
      .input(SetContactHandledInputSchema)
      .output(ContactMessageSchema)
      .mutation(async ({ input }) => {
        try {
          return await service.setHandled(input);
        } catch (error) {
          if (error instanceof ContactMessageNotFoundError) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Mesaj bulunamadı" });
          }
          throw error;
        }
      }),
  });
}
