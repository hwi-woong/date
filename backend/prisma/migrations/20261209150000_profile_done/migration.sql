-- AlterTable
ALTER TABLE "User" ADD COLUMN "profileDone" BOOLEAN NOT NULL DEFAULT false;

-- 이미 아이디를 정한 기존 사용자는 프로필 설정을 마친 것으로 처리
UPDATE "User" SET "profileDone" = true WHERE "handle" IS NOT NULL;
