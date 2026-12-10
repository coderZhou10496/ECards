-- 网页状态统一为规范 3.6 的四态：原 PAUSED（已暂停）并入 ARCHIVED（已归档）
-- 顺序很重要：先把存量数据搬到 ARCHIVED，再收紧枚举，否则类型转换会失败

BEGIN;

UPDATE "custom_pages"
SET "status" = 'ARCHIVED',
    "archivedAt" = COALESCE("archivedAt", NOW())
WHERE "status" = 'PAUSED';

ALTER TYPE "PageStatus" RENAME TO "PageStatus_old";
CREATE TYPE "PageStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'EXPIRED', 'ARCHIVED');

ALTER TABLE "custom_pages"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "PageStatus" USING ("status"::text::"PageStatus"),
  ALTER COLUMN "status" SET DEFAULT 'DRAFT';

DROP TYPE "PageStatus_old";

-- 「暂停时间」随状态一同废弃，归档时间统一用 archivedAt
ALTER TABLE "custom_pages" DROP COLUMN "pausedAt";

COMMIT;
