-- 订单状态精简为 5 态：
-- - REVIEWING（待审核）并入 PRODUCING（制作中）
-- - AFTER_SALES（售后处理中）并入 COMPLETED（已完成）
-- 并回填已提交资料 / 已发布网页的历史订单状态，使其符合自动流转规则

BEGIN;

UPDATE "orders"
SET "status" = 'PRODUCING'
WHERE "status" = 'REVIEWING';

UPDATE "orders"
SET "status" = 'COMPLETED'
WHERE "status" = 'AFTER_SALES';

ALTER TYPE "OrderStatus" RENAME TO "OrderStatus_old";
CREATE TYPE "OrderStatus" AS ENUM (
  'PENDING',
  'PRODUCING',
  'TO_DELIVER',
  'COMPLETED',
  'CANCELLED'
);

ALTER TABLE "orders"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "OrderStatus" USING ("status"::text::"OrderStatus"),
  ALTER COLUMN "status" SET DEFAULT 'PENDING';

DROP TYPE "OrderStatus_old";

-- 已发布网页的待处理/制作中订单自动进入待交付
UPDATE "orders" o
SET "status" = 'TO_DELIVER',
    "deliveredAt" = COALESCE(o."deliveredAt", NOW())
WHERE o."status" IN ('PENDING', 'PRODUCING')
  AND EXISTS (
    SELECT 1 FROM "custom_pages" p
    WHERE p."orderId" = o."id"
      AND p."status" = 'PUBLISHED'
      AND p."deletedAt" IS NULL
  );

-- 客户已提交资料但还没建网页的待处理订单自动进入制作中
UPDATE "orders" o
SET "status" = 'PRODUCING',
    "confirmedAt" = COALESCE(o."confirmedAt", NOW())
WHERE o."status" = 'PENDING'
  AND EXISTS (
    SELECT 1 FROM "material_collections" m
    WHERE m."orderId" = o."id"
      AND m."submittedAt" IS NOT NULL
  );

COMMIT;
