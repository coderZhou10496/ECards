/* eslint-disable no-console -- 本地 CLI 脚本，需要把访问地址打印给使用者 */
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config as loadEnv } from "dotenv";

/**
 * 本地演示数据：创建一位「演示客户」+ 一个已发布的恋爱纪念日网页。
 * 用于本地查看后台与客户展示端效果，不涉及任何真实客户信息。
 *
 * 用法：npm run demo:page
 * 清理：npm run demo:clean
 *
 * 图片来自 prisma/demo-assets（AI 生成的示例图），只写本地存储驱动。
 */

loadEnv({ path: ".env.local" });
loadEnv();

const MARKER = "演示数据（demo:page 生成，可删除）";

const { prisma } = await import("@/server/db/client");

const STORAGE_DIR = process.env.LOCAL_STORAGE_DIR ?? "./.storage";
const DEMO_ASSETS = [
  { file: "cover.jpg", role: "cover", caption: "" },
  { file: "photo-1.jpg", role: "photo", caption: "第一年的春天，西湖边走了一整夜" },
  { file: "photo-2.jpg", role: "photo", caption: "一起看的海" },
  { file: "photo-3.jpg", role: "photo", caption: "把厨房弄得一团糟" },
] as const;

function base62(length: number): string {
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const bytes = randomBytes(length);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

async function main() {
  const existing = await prisma.customPage.findFirst({
    where: { customer: { note: MARKER }, deletedAt: null },
    select: { id: true, slug: true, status: true },
  });

  if (existing) {
    console.log("[demo] 已存在演示网页，直接复用：");
    console.log(`  客户页：http://localhost:3000/love/${existing.slug}`);
    console.log(`  后台：http://localhost:3000/admin/pages/${existing.id}`);
    return;
  }

  const admin = await prisma.admin.findFirst({ select: { id: true } });
  if (!admin) throw new Error("没有管理员账号，请先执行 npm run db:seed");

  const template = await prisma.template.findUniqueOrThrow({
    where: { code: "love-v1" },
    include: { versions: true },
  });
  const version = template.versions[0];
  if (!version) throw new Error("缺少 love-v1 模板版本，请先执行 npm run db:seed");

  const customer = await prisma.customer.create({
    data: { name: "演示 · 阿岛 & 小屿", note: MARKER },
  });

  const order = await prisma.order.create({
    data: {
      orderNo: `SYDEMO${Date.now().toString(36).toUpperCase()}`,
      customerId: customer.id,
      amountCents: 19900,
      packageDays: 30,
      status: "COMPLETED",
      createdById: admin.id,
      title: "恋爱纪念日 · 演示订单",
      note: MARKER,
    },
  });

  const slug = base62(22);
  const page = await prisma.customPage.create({
    data: {
      slug,
      title: "阿岛 & 小屿",
      orderId: order.id,
      customerId: customer.id,
      templateId: template.id,
      templateVersionId: version.id,
      status: "PUBLISHED",
      publishedAt: new Date(),
      effectiveFrom: new Date(),
      expireAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });

  const ids: Record<string, string> = {};

  for (const item of DEMO_ASSETS) {
    const body = readFileSync(path.resolve("prisma/demo-assets", item.file));
    const checksum = createHash("sha256").update(body).digest("hex");
    const key = `objects/demo/${checksum.slice(0, 32)}.jpg`;
    const target = path.resolve(STORAGE_DIR, key);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, body);

    const asset = await prisma.asset.create({
      data: {
        pageId: page.id,
        customerId: customer.id,
        kind: "IMAGE",
        bucket: "local",
        objectKey: key,
        mimeType: "image/jpeg",
        sizeBytes: body.byteLength,
        checksum,
        uploadedById: admin.id,
        ...(item.role === "cover" ? { altText: "封面" } : {}),
      },
    });
    ids[item.file] = asset.id;
  }

  await prisma.customPage.update({
    where: { id: page.id },
    data: {
      config: {
        partnerA: "阿岛",
        partnerB: "小屿",
        startDate: "2021-11-20",
        letter:
          "见字如面。\n这五年里我们搬了三次家，养了一只猫，学会了在吵架之后先抱一下。\n谢谢你愿意把普通的日子过成值得记住的样子。",
        ending: "下一个五年，也一起。",
        coverAssetId: ids["cover.jpg"],
        musicAssetId: null,
        photos: [
          { assetId: ids["photo-1.jpg"], caption: "第一年的春天，西湖边走了一整夜" },
          { assetId: ids["photo-2.jpg"], caption: "一起看的海" },
          { assetId: ids["photo-3.jpg"], caption: "把厨房弄得一团糟" },
        ],
        timeline: [
          { id: "t1", date: "2021-11-20", title: "在一起", description: "西湖边走了一整夜" },
          { id: "t2", date: "2022-11-20", title: "一周年", description: "在厨房做坏了一整桌菜" },
          { id: "t3", date: "2024-06-01", title: "搬进新家", description: "第一次有了自己的阳台" },
        ],
      },
    },
  });

  console.log("[demo] 演示网页已创建并发布：");
  console.log(`  客户页：http://localhost:3000/love/${slug}`);
  console.log(`  后台：http://localhost:3000/admin/pages/${page.id}`);
  console.log(`  订单：http://localhost:3000/admin/orders/${order.id}`);
}

await main();
await prisma.$disconnect();
