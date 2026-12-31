-- 订单不再记录套餐天数，有效期统一在创建网页时确定
ALTER TABLE "orders" DROP COLUMN "packageDays";
