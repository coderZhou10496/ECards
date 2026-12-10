-- 订单状态收敛为 7 态：原 ASSET_PENDING（待收集素材）/ ASSET_COLLECTED（素材已收集）
-- 并入 PRODUCING（制作中）；素材齐全度改为由网页配置派生的界面标记，不再占用状态
-- 顺序：先搬数据，再重建枚举，否则类型转换会失败

BEGIN;

UPDATE "orders"
SET "status" = 'PRODUCING'
WHERE "status" IN ('ASSET_PENDING', 'ASSET_COLLECTED');

ALTER TYPE "OrderStatus" RENAME TO "OrderStatus_old";
CREATE TYPE "OrderStatus" AS ENUM (
  'PENDING',
  'PRODUCING',
  'REVIEWING',
  'TO_DELIVER',
  'COMPLETED',
  'CANCELLED',
  'AFTER_SALES'
);

ALTER TABLE "orders"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "OrderStatus" USING ("status"::text::"OrderStatus"),
  ALTER COLUMN "status" SET DEFAULT 'PENDING';

DROP TYPE "OrderStatus_old";

COMMIT;
