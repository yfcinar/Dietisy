-- AlterTable
ALTER TABLE "DietitianProfile" ADD COLUMN     "preferredFoodSourceIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
