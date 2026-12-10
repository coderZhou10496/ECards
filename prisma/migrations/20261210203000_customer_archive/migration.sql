-- 客户停用（归档）：只加时间戳，不动物业数据；列表默认过滤、禁止新建订单
ALTER TABLE "customers" ADD COLUMN "archivedAt" TIMESTAMPTZ(3);

CREATE INDEX "customers_archivedAt_idx" ON "customers"("archivedAt");
