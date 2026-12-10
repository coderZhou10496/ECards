/* eslint-disable no-console -- 本地 CLI 脚本，需要把访问地址打印给使用者 */
import { rm } from "node:fs/promises";
import path from "node:path";
import { config as loadEnv } from "dotenv";

/**
 * 清理 npm run demo:page 生成的演示数据（只删带演示标记的客户及其网页/订单/素材）。
 * 用法：npm run demo:clean
 */

loadEnv({ path: ".env.local" });
loadEnv();

const MARKER = "演示数据（demo:page 生成，可删除）";
const STORAGE_DIR = process.env.LOCAL_STORAGE_DIR ?? "./.storage";

const { prisma } = await import("@/server/db/client");

const customers = await prisma.customer.findMany({
  where: { note: MARKER },
  select: { id: true, orders: { select: { id: true } }, pages: { select: { id: true } } },
});

if (customers.length === 0) {
  console.log("[demo] 没有需要清理的演示数据");
  process.exit(0);
}

for (const customer of customers) {
  const pageIds = customer.pages.map((page) => page.id);

  const assets = await prisma.asset.findMany({
    where: { OR: [{ customerId: customer.id }, { pageId: { in: pageIds } }] },
    select: { id: true, objectKey: true },
  });

  await prisma.asset.deleteMany({ where: { id: { in: assets.map((asset) => asset.id) } } });
  await prisma.customPage.deleteMany({ where: { id: { in: pageIds } } });
  await prisma.order.deleteMany({
    where: { id: { in: customer.orders.map((order) => order.id) } },
  });
  await prisma.customer.delete({ where: { id: customer.id } });

  for (const asset of assets) {
    await rm(path.resolve(STORAGE_DIR, asset.objectKey), { force: true }).catch(() => undefined);
  }
}

console.log(`[demo] 已清理 ${customers.length} 位演示客户及其网页/订单/素材`);
await prisma.$disconnect();
