import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

const { prisma } = await import("@/server/db/client");
const { hashPassword } = await import("@/server/auth/password");

/**
 * e2e 夹具：一个草稿页（用于预览全流程）+ 一个已到期页（用于拦截验证）。
 * 直接写库 + 写本地存储，避免为了造数据在测试里跑一整套后台接口；
 * 结束后由 cleanup.ts 按 e2e 前缀删除，不影响真实业务数据。
 */

const ADMIN_USERNAME = "e2e_admin";
const ADMIN_PASSWORD = "E2e@Test-2026";
const CUSTOMER_NAME = "E2E 测试客户";
const STORAGE_DIR = process.env.LOCAL_STORAGE_DIR ?? "./.storage";
const FIXTURE_FILE = path.resolve(process.cwd(), ".playwright/fixtures.json");
const E2E_TEMPLATE_DESC = "E2E 测试临时模板（运行后自动清理）";

/* ----------------------------- 媒体夹具 ----------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    const table = CRC_TABLE[(crc ^ byte) & 0xff] ?? 0;
    crc = table ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

/** 生成纯色 PNG：真实文件头 + 真实像素，服务端嗅探与浏览器都能正常处理 */
function makePng(width: number, height: number, rgb: [number, number, number]): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const offset = rowStart + 1 + x * 3;
      raw[offset] = rgb[0];
      raw[offset + 1] = rgb[1];
      raw[offset + 2] = rgb[2];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: truecolor
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** 生成 0.4 秒静音 WAV：Chromium 原生可解码，用于验证音乐控件的真实播放状态 */
function makeWav(seconds = 0.4, sampleRate = 8000): Buffer {
  const samples = Math.floor(seconds * sampleRate);
  const data = Buffer.alloc(samples * 2);
  const header = Buffer.alloc(44);

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(data.length, 40);

  return Buffer.concat([header, data]);
}

function writeObject(key: string, body: Buffer): string {
  const target = path.resolve(process.cwd(), STORAGE_DIR, key);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, body);
  return createHash("sha256").update(body).digest("hex");
}

/* ----------------------------- 数据夹具 ----------------------------- */

async function cleanupPrevious() {
  const admins = await prisma.admin.findMany({
    where: { username: ADMIN_USERNAME },
    select: { id: true },
  });
  for (const admin of admins) {
    await prisma.auditLog.deleteMany({ where: { actorId: admin.id } });
    await prisma.session.deleteMany({ where: { adminId: admin.id } });
  }

  const customers = await prisma.customer.findMany({
    where: { name: CUSTOMER_NAME },
    select: { id: true, orders: { select: { id: true } }, pages: { select: { id: true } } },
  });
  for (const customer of customers) {
    const orderIds = customer.orders.map((order) => order.id);
    const pageIds = customer.pages.map((page) => page.id);
    await prisma.asset.deleteMany({
      where: { OR: [{ customerId: customer.id }, { pageId: { in: pageIds } }] },
    });
    await prisma.customPage.deleteMany({ where: { id: { in: pageIds } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.customer.delete({ where: { id: customer.id } });
  }
  if (admins.length > 0) {
    await prisma.admin.deleteMany({ where: { username: ADMIN_USERNAME } });
  }
}

async function main() {
  await cleanupPrevious();

  const admin = await prisma.admin.create({
    data: {
      username: ADMIN_USERNAME,
      passwordHash: await hashPassword(ADMIN_PASSWORD),
      displayName: "E2E 运行账号",
      role: "OWNER",
      mustChangePassword: false,
    },
  });

  // 旧版 love-v1 模板已从产品种子下线；e2e 网页夹具需要它，运行期间临时创建，结束后由 global-teardown 清理
  let template = await prisma.template.findUnique({
    where: { code: "love-v1" },
    include: { versions: true },
  });
  if (!template) {
    const created = await prisma.template.create({
      data: {
        code: "love-v1",
        name: "恋爱纪念日 · 经典心动",
        theme: "LOVE",
        description: E2E_TEMPLATE_DESC,
        previewKey: "/templates/love-v1",
        latestVersion: 1,
      },
    });
    await prisma.templateVersion.create({
      data: {
        templateId: created.id,
        version: 1,
        defaultConfig: {},
        schema: { version: 1, template: "love-v1" },
        changelog: "E2E 测试临时模板",
      },
    });
    template = await prisma.template.findUniqueOrThrow({
      where: { code: "love-v1" },
      include: { versions: true },
    });
  }
  const version = template.versions[0];
  if (!version) throw new Error("缺少 love-v1 模板版本");
  const createdTemplateCode = template.description === E2E_TEMPLATE_DESC ? "love-v1" : null;

  const customer = await prisma.customer.create({
    data: { name: CUSTOMER_NAME, note: "Playwright 自动生成，可安全删除" },
  });

  const runId = Date.now().toString(36);

  const order = await prisma.order.create({
    data: {
      orderNo: `SYE2E${runId.toUpperCase()}`,
      customerId: customer.id,
      amountCents: 19900,
      createdById: admin.id,
      status: "PRODUCING",
      title: "E2E 恋爱纪念日",
    },
  });

  const expiredOrder = await prisma.order.create({
    data: {
      orderNo: `SYE2X${runId.toUpperCase()}`,
      customerId: customer.id,
      amountCents: 9900,
      createdById: admin.id,
      status: "COMPLETED",
      title: "E2E 已到期页",
    },
  });

  const publishOrder = await prisma.order.create({
    data: {
      orderNo: `SYE2P${runId.toUpperCase()}`,
      customerId: customer.id,
      amountCents: 9900,
      createdById: admin.id,
      status: "PRODUCING",
      title: "E2E 发布流程",
    },
  });

  const publishPage = await prisma.customPage.create({
    data: {
      slug: `e2p${runId}`.padEnd(22, "0").slice(0, 22),
      title: "发布流程测试页",
      orderId: publishOrder.id,
      customerId: customer.id,
      templateId: template.id,
      templateVersionId: version.id,
      status: "DRAFT",
      expireAt: new Date(Date.now() + 30 * 86_400_000),
      config: {
        partnerA: "阿岛",
        partnerB: "小屿",
        startDate: "2023-05-20",
        letter: "发布流程校验用文案。",
        ending: "下次见。",
        coverAssetId: null,
        musicAssetId: null,
        photos: [],
        timeline: [],
      },
    },
  });

  const draftPage = await prisma.customPage.create({
    data: {
      slug: `e2e${runId}`.padEnd(22, "0").slice(0, 22),
      title: "阿岛 & 小屿",
      orderId: order.id,
      customerId: customer.id,
      templateId: template.id,
      templateVersionId: version.id,
      status: "DRAFT",
      expireAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });

  const expiredPage = await prisma.customPage.create({
    data: {
      slug: `e2x${runId}`.padEnd(22, "0").slice(0, 22),
      title: "已到期的回忆",
      orderId: expiredOrder.id,
      customerId: customer.id,
      templateId: template.id,
      templateVersionId: version.id,
      status: "PUBLISHED",
      expireAt: new Date(Date.now() - 86_400_000),
      config: {
        partnerA: "阿岛",
        partnerB: "小屿",
        startDate: "2023-05-20",
        letter: "这一页已经到期。",
        ending: "",
        coverAssetId: null,
        musicAssetId: null,
        photos: [],
        timeline: [],
      },
    },
  });

  const media: { key: string; body: Buffer; mimeType: string; kind: "IMAGE" | "AUDIO" }[] = [
    {
      key: `e2e/${runId}-cover.png`,
      body: makePng(900, 1200, [185, 106, 116]),
      mimeType: "image/png",
      kind: "IMAGE",
    },
    {
      key: `e2e/${runId}-photo1.png`,
      body: makePng(900, 1125, [201, 160, 99]),
      mimeType: "image/png",
      kind: "IMAGE",
    },
    {
      key: `e2e/${runId}-photo2.png`,
      body: makePng(900, 1125, [122, 111, 108]),
      mimeType: "image/png",
      kind: "IMAGE",
    },
    { key: `e2e/${runId}-music.wav`, body: makeWav(), mimeType: "audio/wav", kind: "AUDIO" },
  ];

  const assetIds: Record<string, string> = {};
  const objectKeys: string[] = [];

  for (const item of media) {
    const checksum = writeObject(item.key, item.body);
    objectKeys.push(item.key);
    const asset = await prisma.asset.create({
      data: {
        pageId: draftPage.id,
        customerId: customer.id,
        kind: item.kind,
        bucket: "local",
        objectKey: item.key,
        mimeType: item.mimeType,
        sizeBytes: item.body.byteLength,
        checksum,
        uploadedById: admin.id,
      },
    });
    assetIds[
      item.key
        .split("-")
        .pop()!
        .replace(/\.\w+$/, "")
    ] = asset.id;
  }

  await prisma.customPage.update({
    where: { id: draftPage.id },
    data: {
      config: {
        partnerA: "阿岛",
        partnerB: "小屿",
        startDate: "2023-05-20",
        letter: "第一年的春天，我们在西湖边走了一整夜。\n第二年的冬天，我们养了一只叫豆豆的猫。",
        ending: "下一个五年，也一起。",
        coverAssetId: assetIds.cover,
        musicAssetId: assetIds.music,
        photos: [
          { assetId: assetIds.photo1, caption: "第一次旅行" },
          { assetId: assetIds.photo2, caption: "一起看的海" },
        ],
        timeline: [
          { id: "t1", date: "2023-05-20", title: "在一起", description: "西湖边走了一整夜" },
          { id: "t2", date: "2024-05-20", title: "一周年", description: "在厨房做坏了一整桌菜" },
        ],
      },
    },
  });

  mkdirSync(path.dirname(FIXTURE_FILE), { recursive: true });
  writeFileSync(
    FIXTURE_FILE,
    JSON.stringify(
      {
        admin: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
        slug: draftPage.slug,
        expiredSlug: expiredPage.slug,
        publishSlug: publishPage.slug,
        publishPageId: publishPage.id,
        assetIds,
        objectKeys,
        customerId: customer.id,
        orderIds: [order.id, expiredOrder.id, publishOrder.id],
        pageIds: [draftPage.id, expiredPage.id, publishPage.id],
        createdTemplateCode,
      },
      null,
      2,
    ),
  );

  console.log(`[e2e] 夹具就绪：草稿页 /love/${draftPage.slug}，到期页 /love/${expiredPage.slug}`);
}

await main();
await prisma.$disconnect();
