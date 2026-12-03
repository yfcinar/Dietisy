-- CreateEnum
CREATE TYPE "DataAccessResource" AS ENUM ('CLIENT_PROFILE', 'DIET_PLAN', 'TRACKING', 'PROGRESS', 'DAY_COMMENT', 'DATA_EXPORT');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "anonymizedAt" TIMESTAMP(3),
ADD COLUMN     "deletionRequestedAt" TIMESTAMP(3),
ADD COLUMN     "deletionScheduledFor" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "DataAccessLog" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "actorRole" "Role" NOT NULL,
    "subjectClientId" TEXT NOT NULL,
    "resource" "DataAccessResource" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DataAccessLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DataAccessLog_subjectClientId_createdAt_idx" ON "DataAccessLog"("subjectClientId", "createdAt");

-- CreateIndex
CREATE INDEX "DataAccessLog_actorUserId_subjectClientId_resource_createdA_idx" ON "DataAccessLog"("actorUserId", "subjectClientId", "resource", "createdAt");
