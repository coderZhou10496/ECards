-- 恋爱纪念日订单增加周年/天数目标；历史订单为空时按一周年处理
ALTER TABLE "orders"
ADD COLUMN "anniversaryUnit" VARCHAR(8),
ADD COLUMN "anniversaryValue" INTEGER;
