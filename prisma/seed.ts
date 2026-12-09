import { config as loadEnv } from "dotenv";

// Prisma CLI 与 tsx 都不会自动加载 .env，这里显式加载（.env.local 优先）
loadEnv({ path: ".env.local" });
loadEnv();

const { prisma } = await import("../src/server/db/client");
const { hashPassword } = await import("../src/server/auth/password");

/** 恋爱纪念日模板（love-v1）默认配置；客户内容一律从数据库读取，模板中不含任何真实客户信息 */
const LOVE_DEFAULT_CONFIG = {
  version: 1,
  couple: { from: "", to: "" },
  startDate: "",
  hero: { title: "我们的故事", subtitle: "" },
  letter: { title: "写给你", body: "" },
  timeline: [],
  gallery: { assetIds: [], layout: "carousel" },
  music: { assetId: null, title: "" },
  theme: { accent: "#b96a74" },
} as const;

/** 该版本接受的 config 结构摘要，供后台动态渲染表单（阶段 5 使用） */
const LOVE_CONFIG_SCHEMA = {
  version: 1,
  fields: [
    { key: "couple.from", label: "你的称呼", type: "string", required: true, maxLength: 16 },
    { key: "couple.to", label: "TA 的称呼", type: "string", required: true, maxLength: 16 },
    { key: "startDate", label: "恋爱起始日期", type: "date", required: true },
    { key: "hero.title", label: "封面标题", type: "string", required: true, maxLength: 24 },
    { key: "hero.subtitle", label: "封面副标题", type: "string", required: false, maxLength: 60 },
    { key: "letter.title", label: "情书标题", type: "string", required: false, maxLength: 24 },
    { key: "letter.body", label: "情书正文", type: "text", required: true, maxLength: 2000 },
    {
      key: "timeline",
      label: "重要事件",
      type: "array",
      required: false,
      maxItems: 20,
      item: [
        { key: "date", type: "date", required: true },
        { key: "title", type: "string", required: true, maxLength: 24 },
        { key: "description", type: "string", required: false, maxLength: 120 },
      ],
    },
    {
      key: "gallery.assetIds",
      label: "相册图片",
      type: "assetList",
      kind: "IMAGE",
      required: true,
      minItems: 1,
    },
    { key: "music.assetId", label: "背景音乐", type: "asset", kind: "AUDIO", required: false },
  ],
} as const;

async function seedTemplate(): Promise<void> {
  const template = await prisma.template.upsert({
    where: { code: "love-v1" },
    update: { name: "恋爱纪念日 · 经典", theme: "LOVE", latestVersion: 1 },
    create: {
      code: "love-v1",
      name: "恋爱纪念日 · 经典",
      theme: "LOVE",
      description: "开场封面 + 恋爱天数 + 相册轮播 + 时间轴 + 情书 + 背景音乐",
      latestVersion: 1,
    },
  });

  await prisma.templateVersion.upsert({
    where: { templateId_version: { templateId: template.id, version: 1 } },
    update: { defaultConfig: LOVE_DEFAULT_CONFIG, schema: LOVE_CONFIG_SCHEMA },
    create: {
      templateId: template.id,
      version: 1,
      defaultConfig: LOVE_DEFAULT_CONFIG,
      schema: LOVE_CONFIG_SCHEMA,
      changelog: "MVP 初版：恋爱纪念日主题",
    },
  });

  console.log(`[seed] 模板就绪：${template.code} (v1)`);
}

async function seedOwner(): Promise<void> {
  const username = process.env.ADMIN_INIT_USERNAME ?? "owner";
  const password = process.env.ADMIN_INIT_PASSWORD;
  const displayName = process.env.ADMIN_INIT_DISPLAY_NAME ?? "负责人";

  if (!password) {
    throw new Error("[seed] 缺少 ADMIN_INIT_PASSWORD，请先在 .env.local 中配置一个初始密码");
  }

  const existing = await prisma.admin.findUnique({ where: { username } });
  if (existing) {
    // 已存在时只纠正角色与状态，绝不重置密码（避免覆盖已修改的密码）
    await prisma.admin.update({
      where: { username },
      data: { role: "OWNER", status: "ACTIVE" },
    });
    console.log(`[seed] 管理员已存在，保持不变：${username}`);
    return;
  }

  await prisma.admin.create({
    data: {
      username,
      passwordHash: await hashPassword(password),
      displayName,
      role: "OWNER",
      status: "ACTIVE",
      mustChangePassword: true,
    },
  });
  console.log(`[seed] 已创建负责人账号：${username}（首次登录须修改密码）`);
}

async function seedSettings(): Promise<void> {
  const settings = [
    { key: "site.name", value: "时屿", description: "站点名称" },
    { key: "site.support_wechat", value: "", description: "客服微信" },
    { key: "expiry.reminder_days", value: 7, description: "到期提醒提前天数" },
  ];

  for (const item of settings) {
    await prisma.systemSetting.upsert({
      where: { key: item.key },
      update: { description: item.description },
      create: item,
    });
  }
  console.log(`[seed] 系统配置就绪：${settings.length} 项`);
}

async function main(): Promise<void> {
  await seedTemplate();
  await seedOwner();
  await seedSettings();

  const [templates, admins, customers] = await Promise.all([
    prisma.template.count(),
    prisma.admin.count(),
    prisma.customer.count(),
  ]);
  console.log(`[seed] 完成：模板 ${templates} 个，管理员 ${admins} 个，客户 ${customers} 个`);
}

try {
  await main();
} catch (error) {
  console.error("[seed] 失败：", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
