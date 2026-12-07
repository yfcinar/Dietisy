import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  AdminVerifyFoodInputSchema,
  FoodBulkImportInputSchema,
  FoodBulkImportResultSchema,
  FoodCreateInputSchema,
  FoodDetailSchema,
  FoodSearchInputSchema,
  FoodSearchResultSchema,
  FoodSourceOptionSchema,
  FoodUpdateImageInputSchema,
} from "@dietisy/shared";
import { adminProcedure, dietitianOrAdminProcedure, protectedProcedure, router } from "../trpc/trpc";
import type { FoodsService } from "./foods.service";
import { FoodNotFoundError, FoodSourceNotFoundError } from "./foods.errors";

function mapFoodNotFound(error: unknown): never {
  if (error instanceof FoodNotFoundError) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Besin bulunamadı" });
  }
  throw error;
}

export function createFoodsRouter(foodsService: FoodsService) {
  return router({
    search: protectedProcedure
      .input(FoodSearchInputSchema)
      .output(FoodSearchResultSchema)
      .query(({ input }) => foodsService.search(input)),

    sources: protectedProcedure.output(z.array(FoodSourceOptionSchema)).query(() => foodsService.listSources()),

    getById: protectedProcedure
      .input(z.object({ id: z.string().uuid() }))
      .output(FoodDetailSchema)
      .query(async ({ input }) => {
        try {
          return await foodsService.getById(input.id);
        } catch (error) {
          mapFoodNotFound(error);
        }
      }),

    create: dietitianOrAdminProcedure
      .input(FoodCreateInputSchema)
      .output(FoodDetailSchema)
      .mutation(({ input, ctx }) => foodsService.create(input, ctx.user.id)),

    updateImage: dietitianOrAdminProcedure
      .input(FoodUpdateImageInputSchema)
      .output(FoodDetailSchema)
      .mutation(async ({ input }) => {
        try {
          return await foodsService.updateImage(input.id, input.imageUrl);
        } catch (error) {
          mapFoodNotFound(error);
        }
      }),
  });
}

export function createAdminFoodsRouter(foodsService: FoodsService) {
  return router({
    // Önizleme (dryRun) ve içe aktarma aynı uç noktadan; yazma yalnızca dryRun=false iken olur.
    bulkImport: adminProcedure
      .input(FoodBulkImportInputSchema)
      .output(FoodBulkImportResultSchema)
      .mutation(async ({ input, ctx }) => {
        try {
          return await foodsService.bulkImport(ctx.user.id, input);
        } catch (error) {
          if (error instanceof FoodSourceNotFoundError) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Seçilen besin kaynağı bulunamadı" });
          }
          throw error;
        }
      }),

    verify: adminProcedure
      .input(AdminVerifyFoodInputSchema)
      .output(FoodDetailSchema)
      .mutation(async ({ input }) => {
        try {
          return await foodsService.verify(input.id, input.approve);
        } catch (error) {
          mapFoodNotFound(error);
        }
      }),
  });
}
