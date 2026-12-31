import { readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

const FIXTURE_FILE = path.resolve(process.cwd(), ".playwright/fixtures.json");

/** e2e 收尾：删除夹具数据与媒体文件，保持开发库干净（即使测试失败也会执行） */
export default async function globalTeardown() {
  const { prisma } = await import("@/server/db/client");

  type Fixtures = {
    admin: { username: string };
    customerId: string;
    orderIds: string[];
    pageIds: string[];
    objectKeys: string[];
    createdTemplateCode?: string | null;
  };

  const fixtures = JSON.parse(readFileSync(FIXTURE_FILE, "utf8")) as Fixtures;

  const admin = await prisma.admin.findUnique({ where: { username: fixtures.admin.username } });
  if (admin) {
    await prisma.auditLog.deleteMany({ where: { actorId: admin.id } });
    await prisma.session.deleteMany({ where: { adminId: admin.id } });
  }

  await prisma.asset.deleteMany({ where: { pageId: { in: fixtures.pageIds } } });
  await prisma.customPage.deleteMany({ where: { id: { in: fixtures.pageIds } } });
  await prisma.order.deleteMany({ where: { id: { in: fixtures.orderIds } } });
  await prisma.customer.deleteMany({ where: { id: fixtures.customerId } });
  if (admin) await prisma.admin.delete({ where: { id: admin.id } });

  if (fixtures.createdTemplateCode) {
    const template = await prisma.template.findUnique({
      where: { code: fixtures.createdTemplateCode },
      select: { id: true, _count: { select: { pages: true } } },
    });
    if (template && template._count.pages === 0) {
      await prisma.templateVersion.deleteMany({ where: { templateId: template.id } });
      await prisma.template.delete({ where: { id: template.id } });
    }
  }

  const storageDir = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? "./.storage");
  for (const key of fixtures.objectKeys) {
    await rm(path.join(storageDir, key), { force: true });
  }

  await prisma.$disconnect();
  console.log("[e2e] 夹具已清理");
}
