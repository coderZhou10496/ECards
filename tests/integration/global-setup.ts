import { config as loadEnv } from "dotenv";
import { prisma } from "../../src/server/db/client";

loadEnv({ path: ".env.local" });
loadEnv();

/**
 * 集成测试夹具：部分历史测试用例验证网页创建与发布流程，需要 love-v1/v2/v3 作为临时模板。
 * 这些旧模板已从产品种子与对外模板目录下线，这里只在测试运行期间临时创建，结束后清理。
 */
const FIXTURE_TEMPLATES = [
  { code: "love-v1", name: "恋爱纪念日 · 经典心动", description: "集成测试临时模板" },
  { code: "love-v2", name: "恋爱纪念日 · 温柔画册", description: "集成测试临时模板" },
  { code: "love-v3", name: "恋爱纪念日 · 胶片电影", description: "集成测试临时模板" },
];

export default async function setup() {
  const created: string[] = [];

  for (const item of FIXTURE_TEMPLATES) {
    const existing = await prisma.template.findUnique({ where: { code: item.code }, select: { id: true } });
    if (existing) continue;

    const template = await prisma.template.create({
      data: {
        code: item.code,
        name: item.name,
        theme: "LOVE",
        description: item.description,
        previewKey: `/templates/${item.code}`,
        latestVersion: 1,
      },
      select: { id: true },
    });
    await prisma.templateVersion.create({
      data: {
        templateId: template.id,
        version: 1,
        defaultConfig: {},
        schema: { version: 1, template: item.code },
        changelog: "集成测试临时模板",
      },
    });
    created.push(item.code);
  }

  return async () => {
    for (const code of created) {
      const template = await prisma.template.findUnique({
        where: { code },
        select: { id: true, _count: { select: { pages: true } } },
      });
      if (!template || template._count.pages > 0) continue;
      await prisma.templateVersion.deleteMany({ where: { templateId: template.id } });
      await prisma.template.delete({ where: { id: template.id } });
    }
    await prisma.$disconnect();
  };
}
