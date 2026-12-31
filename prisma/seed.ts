import { config as loadEnv } from "dotenv";

// Prisma CLI 与 tsx 都不会自动加载 .env，这里显式加载（.env.local 优先）
loadEnv({ path: ".env.local" });
loadEnv();

const { prisma } = await import("../src/server/db/client");
const { hashPassword } = await import("../src/server/auth/password");

async function seedTemplate(): Promise<void> {
  // 恋爱表白模板（confession-v1）：电影感 8 章节 + 「我愿意 / 让我想想」双结局演示页
  const { confessionDemoConfig } = await import("../src/features/confession/confession-config");
  const CONFESSION_CONFIG_SCHEMA = {
    version: 1,
    template: "confession-v1",
    sections: [
      "hero",
      "meeting",
      "moments",
      "feelings",
      "letter",
      "preparation",
      "confession",
      "ending",
    ],
    ending: ["accepted", "thinking"],
    fields: [
      { key: "people.senderName", label: "告白者称呼", type: "string", required: true, maxLength: 16 },
      { key: "people.recipientName", label: "被表白者称呼", type: "string", required: true, maxLength: 16 },
      { key: "theme.musicUrl", label: "背景音乐地址（需有使用授权，留空隐藏音乐按钮）", type: "string", required: false },
      { key: "options.showMusic", label: "显示音乐按钮", type: "boolean" },
      { key: "options.showPetals", label: "显示花瓣动画", type: "boolean" },
      { key: "options.showChapterProgress", label: "显示章节进度", type: "boolean" },
    ],
  } as const;

  const confessionTemplate = await prisma.template.upsert({
    where: { code: "confession-v1" },
    update: {
      name: "恋爱表白 · 电影告白",
      theme: "PROPOSAL",
      description:
        "电影感恋爱表白网页：初遇、心动瞬间、心意、手写信、告白准备、正式告白与双结局回应，手机端优先，图片与文字均可替换。",
      previewKey: "/templates/confession-v1",
      latestVersion: 1,
    },
    create: {
      code: "confession-v1",
      name: "恋爱表白 · 电影告白",
      theme: "PROPOSAL",
      description:
        "电影感恋爱表白网页：初遇、心动瞬间、心意、手写信、告白准备、正式告白与双结局回应，手机端优先，图片与文字均可替换。",
      previewKey: "/templates/confession-v1",
      latestVersion: 1,
    },
  });

  await prisma.templateVersion.upsert({
    where: { templateId_version: { templateId: confessionTemplate.id, version: 1 } },
    update: { defaultConfig: confessionDemoConfig, schema: CONFESSION_CONFIG_SCHEMA },
    create: {
      templateId: confessionTemplate.id,
      version: 1,
      defaultConfig: confessionDemoConfig,
      schema: CONFESSION_CONFIG_SCHEMA,
      changelog: "恋爱表白主题 · 电影告白 初版",
    },
  });

  console.log(`[seed] 模板就绪：${confessionTemplate.code} (v1) · 电影告白`);
  // 恋爱表白模板二（confession-v2 / letter-paper）：复古信笺 8 模块与「我愿意 / 让我想想」双分支
  const { letterConfessionDemoConfig } = await import(
    "../src/features/letter-confession/letter-config"
  );
  const LETTER_CONFESSION_CONFIG_SCHEMA = {
    version: 1,
    template: "letter-paper",
    sections: [
      "letter-hero",
      "opening",
      "moments",
      "feelings",
      "main-letter",
      "preparation",
      "confession",
      "response",
    ],
    ending: ["accepted", "thinking"],
    fields: [
      { key: "people.senderName", label: "告白者称呼", type: "string", required: true, maxLength: 16 },
      { key: "people.recipientName", label: "被表白者称呼", type: "string", required: true, maxLength: 16 },
      { key: "theme.accent", label: "主题强调色", type: "string", required: false },
      { key: "options.musicUrl", label: "背景音乐地址（需有使用授权，留空隐藏音乐按钮）", type: "string", required: false },
      { key: "options.showMusic", label: "显示音乐按钮", type: "boolean" },
      { key: "options.showReadingProgress", label: "显示阅读进度", type: "boolean" },
      { key: "options.enableEnvelopeAnimation", label: "启用拆信封动画", type: "boolean" },
      { key: "options.enablePaperAnimation", label: "启用信纸展开动画", type: "boolean" },
    ],
  } as const;

  const letterConfessionDescription =
    "复古信笺恋爱表白网页：从一枚信封拆开，经历相遇、心动便签、心意、完整情书、告白准备、正式告白与「我愿意 / 让我想想」双分支回信，图片与文字均可替换。";

  const letterTemplate = await prisma.template.upsert({
    where: { code: "confession-v2" },
    update: {
      name: "恋爱表白 · 一封写给你的信",
      theme: "PROPOSAL",
      description: letterConfessionDescription,
      previewKey: "/templates/confession-v2",
      latestVersion: 1,
    },
    create: {
      code: "confession-v2",
      name: "恋爱表白 · 一封写给你的信",
      theme: "PROPOSAL",
      description: letterConfessionDescription,
      previewKey: "/templates/confession-v2",
      latestVersion: 1,
    },
  });

  await prisma.templateVersion.upsert({
    where: { templateId_version: { templateId: letterTemplate.id, version: 1 } },
    update: { defaultConfig: letterConfessionDemoConfig, schema: LETTER_CONFESSION_CONFIG_SCHEMA },
    create: {
      templateId: letterTemplate.id,
      version: 1,
      defaultConfig: letterConfessionDemoConfig,
      schema: LETTER_CONFESSION_CONFIG_SCHEMA,
      changelog: "恋爱表白主题 · 一封写给你的信 初版（复古信笺 8 模块 / 12 张素材 / 双分支回信）",
    },
  });

  console.log(`[seed] 模板就绪：${letterTemplate.code} (v1) · 一封写给你的信`);


  // 恋爱纪念日 · 时光纪念册（love-v4）：按精简版实现说明制作的独立前端配置驱动模板
  const [{ anniversaryDemoConfig }, { LOVE_ANNIVERSARY_SHOWCASE_OPTION }] = await Promise.all([
    import("../src/features/anniversary/anniversary-config"),
    import("../src/lib/love-templates"),
  ]);
  const ANNIVERSARY_CONFIG_SCHEMA = {
    version: 1,
    template: "love-v4",
    sections: [
      "hero",
      "meeting",
      "daily",
      "dating",
      "travel",
      "dates",
      "anniversary",
      "letter",
    ],
    fields: [
      { key: "couple.maleName", label: "男生姓名", type: "string", required: true, maxLength: 20 },
      { key: "couple.femaleName", label: "女生姓名", type: "string", required: true, maxLength: 20 },
      {
        key: "couple.relationshipStartDate",
        label: "正式恋爱日期",
        type: "date",
        required: true,
      },
      { key: "couple.firstMeetingDate", label: "初次相遇日期（选填）", type: "date", required: false },
      { key: "page.title", label: "页面主标题", type: "string", required: true, maxLength: 30 },
      { key: "page.subtitle", label: "页面副标题", type: "text", required: false, maxLength: 120 },
      { key: "meeting.story", label: "相识故事（选填，留空使用默认文案）", type: "text" },
      { key: "letter.greeting", label: "情书称呼", type: "string" },
      { key: "letter.body", label: "情书正文", type: "text" },
      { key: "letter.signature", label: "情书落款", type: "string" },
      { key: "music.src", label: "背景音乐地址（选填）", type: "string", required: false },
    ],
  } as const;

  const anniversaryTemplate = await prisma.template.upsert({
    where: { code: LOVE_ANNIVERSARY_SHOWCASE_OPTION.code },
    update: {
      name: LOVE_ANNIVERSARY_SHOWCASE_OPTION.name,
      theme: "LOVE",
      description: LOVE_ANNIVERSARY_SHOWCASE_OPTION.description,
      previewKey: `/templates/${LOVE_ANNIVERSARY_SHOWCASE_OPTION.code}`,
      latestVersion: 1,
    },
    create: {
      code: LOVE_ANNIVERSARY_SHOWCASE_OPTION.code,
      name: LOVE_ANNIVERSARY_SHOWCASE_OPTION.name,
      theme: "LOVE",
      description: LOVE_ANNIVERSARY_SHOWCASE_OPTION.description,
      previewKey: `/templates/${LOVE_ANNIVERSARY_SHOWCASE_OPTION.code}`,
      latestVersion: 1,
    },
  });

  await prisma.templateVersion.upsert({
    where: { templateId_version: { templateId: anniversaryTemplate.id, version: 1 } },
    update: { defaultConfig: anniversaryDemoConfig, schema: ANNIVERSARY_CONFIG_SCHEMA },
    create: {
      templateId: anniversaryTemplate.id,
      version: 1,
      defaultConfig: anniversaryDemoConfig,
      schema: ANNIVERSARY_CONFIG_SCHEMA,
      changelog: "恋爱纪念日主题 · 时光纪念册 初版（8 章节 / 24 张场景素材）",
    },
  });

  console.log(`[seed] 模板就绪：${anniversaryTemplate.code} (v1) · 时光纪念册`);

  // 恋爱纪念日 · 时光放映厅（love-v5 / cinematic-dark）：按《恋爱纪念日网页模板：时光放映厅》实现
  const [{ cinematicDemoConfig }, { LOVE_CINEMATIC_SHOWCASE_OPTION }] = await Promise.all([
    import("../src/features/cinematic-anniversary/cinematic-config"),
    import("../src/lib/love-templates"),
  ]);
  const CINEMATIC_CONFIG_SCHEMA = {
    version: 1,
    template: "cinematic-dark",
    sections: [
      "hero",
      "meeting",
      "daily",
      "dating",
      "travel",
      "milestones",
      "anniversary",
      "letter",
    ],
    fields: [
      { key: "couple.maleName", label: "男生姓名", type: "string", required: true, maxLength: 20 },
      { key: "couple.femaleName", label: "女生姓名", type: "string", required: true, maxLength: 20 },
      {
        key: "couple.relationshipStartDate",
        label: "正式恋爱日期",
        type: "date",
        required: true,
      },
      { key: "couple.firstMeetingDate", label: "初次相遇日期（选填）", type: "date", required: false },
      { key: "page.title", label: "页面主标题", type: "string", required: true, maxLength: 30 },
      { key: "page.subtitle", label: "页面副标题", type: "text", required: false, maxLength: 120 },
      { key: "page.theme", label: "页面主题", type: "string", required: false, defaultValue: "cinematic-dark" },
      { key: "page.accentColor", label: "主题强调色", type: "string", required: false, defaultValue: "#C9A875" },
      { key: "hero.buttonText", label: "片头按钮文案", type: "string", required: false },
      { key: "meeting.story", label: "相识故事（选填，留空使用默认文案）", type: "text" },
      { key: "meeting.date", label: "初次相遇日期（选填）", type: "date", required: false },
      { key: "letter.greeting", label: "情书称呼", type: "string" },
      { key: "letter.body", label: "情书正文", type: "text" },
      { key: "letter.signature", label: "情书落款", type: "string" },
      { key: "music.enabled", label: "是否启用背景音乐", type: "boolean", defaultValue: false },
      { key: "music.src", label: "背景音乐地址（选填）", type: "string", required: false },
    ],
  } as const;

  const cinematicTemplate = await prisma.template.upsert({
    where: { code: LOVE_CINEMATIC_SHOWCASE_OPTION.code },
    update: {
      name: LOVE_CINEMATIC_SHOWCASE_OPTION.name,
      theme: "LOVE",
      description: LOVE_CINEMATIC_SHOWCASE_OPTION.description,
      previewKey: `/templates/${LOVE_CINEMATIC_SHOWCASE_OPTION.code}`,
      latestVersion: 1,
    },
    create: {
      code: LOVE_CINEMATIC_SHOWCASE_OPTION.code,
      name: LOVE_CINEMATIC_SHOWCASE_OPTION.name,
      theme: "LOVE",
      description: LOVE_CINEMATIC_SHOWCASE_OPTION.description,
      previewKey: `/templates/${LOVE_CINEMATIC_SHOWCASE_OPTION.code}`,
      latestVersion: 1,
    },
  });

  await prisma.templateVersion.upsert({
    where: { templateId_version: { templateId: cinematicTemplate.id, version: 1 } },
    update: { defaultConfig: cinematicDemoConfig, schema: CINEMATIC_CONFIG_SCHEMA },
    create: {
      templateId: cinematicTemplate.id,
      version: 1,
      defaultConfig: cinematicDemoConfig,
      schema: CINEMATIC_CONFIG_SCHEMA,
      changelog: "恋爱纪念日主题 · 时光放映厅 初版（8 章节 / 24 张场景素材 / 深色电影主题）",
    },
  });

  console.log(`[seed] 模板就绪：${cinematicTemplate.code} (v1) · 时光放映厅`);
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
