-- AlterTable
ALTER TABLE "User" ADD COLUMN "birthday" TEXT;

-- CreateTable
CREATE TABLE "CelebrationLog" (
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CelebrationLog_pkey" PRIMARY KEY ("key")
);
