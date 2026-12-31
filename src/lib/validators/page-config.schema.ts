import { z } from "zod";
import { ANNIVERSARY_UNITS, isValidAnniversaryTarget } from "@/lib/anniversary-target";

/**
 * 页面配置结构（config JSON 的权威校验）。
 * 放在 lib/ 下：后台表单与服务端保存共用同一份规则，避免两套逻辑。
 * 配置按模板版本演进：configVersion=1 对应 love-v1。
 */

const dateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式必须为 YYYY-MM-DD");

const assetId = z.string().trim().min(1).max(32);

export const timelineItemSchema = z.object({
  id: z.string().trim().min(1).max(32),
  date: dateOnly,
  title: z.string().trim().min(1, "请填写事件标题").max(40),
  description: z.string().trim().max(200).default(""),
});

export const photoItemSchema = z.object({
  assetId,
  caption: z.string().trim().max(60).default(""),
});

/** 「关于我们」恋爱档案：一条问答/一个关于我们的小事实 */
export const factItemSchema = z.object({
  id: z.string().trim().min(1).max(32),
  label: z.string().trim().min(1, "请填写标题").max(20, "标题最多 20 字"),
  value: z.string().trim().min(1, "请填写内容").max(80, "内容最多 80 字"),
});

/** 「一起完成的事」心愿清单：done=true 表示已实现 */
export const wishItemSchema = z.object({
  id: z.string().trim().min(1).max(32),
  text: z.string().trim().min(1, "请填写心愿").max(80, "心愿最多 80 字"),
  done: z.boolean().default(false),
});

/** 「心动瞬间」想对你说的小情话：一行一句短句 */
export const heartbeatItemSchema = z.object({
  id: z.string().trim().min(1).max(32),
  text: z.string().trim().min(1, "请填写一句小情话").max(80, "每句最多 80 字"),
});

export const loveConfigSchema = z.object({
  partnerA: z.string().trim().min(1, "请填写第一位称呼").max(20),
  partnerB: z.string().trim().min(1, "请填写第二位称呼").max(20),
  /** 恋爱起始日，恋爱天数按此日期计算（服务端时区） */
  startDate: dateOnly,
  /** 情书/告白正文，纯文本，渲染时不做 HTML 解析 */
  letter: z.string().trim().max(4000).default(""),
  /** 结尾祝福 */
  ending: z.string().trim().max(200).default(""),
  coverAssetId: assetId.nullable().default(null),
  musicAssetId: assetId.nullable().default(null),
  photos: z.array(photoItemSchema).max(24, "最多 24 张照片").default([]),
  timeline: z.array(timelineItemSchema).max(30, "最多 30 个时间轴节点").default([]),
  /** 关于我们 · 恋爱档案（可选，为空时不展示该章节） */
  facts: z.array(factItemSchema).max(12, "最多 12 条档案").default([]),
  /** 一起完成的事 · 心愿清单（可选，为空时不展示该章节；放在页面最后） */
  wishes: z.array(wishItemSchema).max(20, "最多 20 个心愿").default([]),
  /** 心动瞬间 · 想对你说的小情话（可选，为空时不展示该章节） */
  heartbeats: z.array(heartbeatItemSchema).max(30, "最多 30 句小情话").default([]),
});

export type LoveConfig = z.infer<typeof loveConfigSchema>;
export type TimelineItem = z.infer<typeof timelineItemSchema>;
export type PhotoItem = z.infer<typeof photoItemSchema>;
export type FactItem = z.infer<typeof factItemSchema>;
export type WishItem = z.infer<typeof wishItemSchema>;
export type HeartbeatItem = z.infer<typeof heartbeatItemSchema>;

/**
 * 恋爱纪念日 · 时光纪念册 / 时光放映厅（love-v4 / love-v5）配置校验。
 * 这两套模板由「资料收集 → 自动生成配置」产出，结构较大；这里严格校验关键结构，
 * 其余文案字段由生成器补全，编辑器保存时沿用同一份校验。
 */
const anniversaryTargetSchema = z
  .object({
    unit: z.enum(ANNIVERSARY_UNITS),
    value: z.number().int(),
  })
  .superRefine((value, ctx) => {
    if (!isValidAnniversaryTarget(value.unit, value.value)) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message:
          value.unit === "YEARS" ? "周年数需在 1–100 之间" : "自定义天数需在 1–36500 之间",
      });
    }
  });

const showcaseAnniversaryConfigSchema = z
  .object({
    /** 选填：为空时模板按一周年展示（兼容历史配置） */
    anniversaryTarget: anniversaryTargetSchema.optional(),
    couple: z.object({
      maleName: z.string().trim().min(1, "请填写网页里第一位名字").max(20),
      femaleName: z.string().trim().min(1, "请填写网页里第二位名字").max(20),
      relationshipStartDate: dateOnly,
      firstMeetingDate: z.string().trim().optional().default(""),
    }),
    page: z.object({
      title: z.string().trim().min(1).max(120),
      subtitle: z.string().trim().max(300),
      theme: z.string().trim().min(1),
    }).passthrough(),
    // 客户没有上传首页封面/相遇照片时允许为空，页面不显示模板默认图
    hero: z.object({ image: z.string().trim() }).passthrough(),
    meeting: z.object({ enabled: z.boolean(), image: z.string().trim() }).passthrough(),
    daily: z.object({ items: z.array(z.object({ image: z.string().trim().min(1) }).passthrough()) }).passthrough(),
    dating: z.object({ items: z.array(z.object({ image: z.string().trim().min(1) }).passthrough()) }).passthrough(),
    travel: z.object({ items: z.array(z.object({ image: z.string().trim().min(1) }).passthrough()) }).passthrough(),
    anniversary: z.object({
      mainImage: z.string().trim(),
      // 客户只上传 1 张纪念日照片时辅图为空字符串，页面会隐藏辅图
      secondaryImage: z.string().trim(),
    }).passthrough(),
    // 「写给你的信」不要求配图（历史配置里多余的 image/ratio 由 passthrough 兼容）
    letter: z.object({ enabled: z.boolean() }).passthrough(),
    music: z
      .object({
        enabled: z.boolean(),
        src: z.string(),
        style: z.enum(["A", "B", "C"]).optional(),
      })
      .passthrough(),
  })
  .passthrough();

const cinematicAnniversaryConfigSchema = showcaseAnniversaryConfigSchema
  .extend({
    template: z.literal("cinematic-dark"),
    milestones: z.object({
      // 没有对应客户照片的重要时刻允许 image 为空字符串，页面只展示文字
      items: z.array(z.object({ image: z.string().trim() }).passthrough()),
    }).passthrough(),
    page: z.object({
      title: z.string().trim().min(1).max(120),
      subtitle: z.string().trim().max(300),
      theme: z.literal("cinematic-dark"),
      accentColor: z.string().trim().min(1).max(32),
    }).passthrough(),
  })
  .passthrough();

const confessionBaseConfigSchema = z
  .object({
    theme: z.object({}).passthrough(),
    people: z.object({
      senderName: z.string().trim().min(1, "请填写网页里你的名字").max(20),
      recipientName: z.string().trim().min(1, "请填写网页里 TA 的名字").max(20),
    }),
    images: z.object({}).passthrough(),
    copy: z.object({}).passthrough(),
    options: z.object({}).passthrough(),
  })
  .passthrough();

const letterConfessionConfigSchema = confessionBaseConfigSchema
  .extend({
    template: z.literal("letter-paper"),
  })
  .passthrough();

/** 模板编码 → 配置校验器；新增主题时在这里登记，避免未校验的 JSON 入库 */
export const CONFIG_SCHEMAS = {
  "love-v1": loveConfigSchema,
  "love-v2": loveConfigSchema,
  "love-v3": loveConfigSchema,
  "love-v4": showcaseAnniversaryConfigSchema,
  "love-v5": cinematicAnniversaryConfigSchema,
  "confession-v1": confessionBaseConfigSchema,
  "confession-v2": letterConfessionConfigSchema,
} as const;

/** 由客户资料自动生成配置的四套模板 */
export const GENERATED_TEMPLATE_CODES = [
  "love-v4",
  "love-v5",
  "confession-v1",
  "confession-v2",
] as const;
export type GeneratedTemplateCode = (typeof GENERATED_TEMPLATE_CODES)[number];

export function isGeneratedTemplateCode(code: string): code is GeneratedTemplateCode {
  return (GENERATED_TEMPLATE_CODES as readonly string[]).includes(code);
}

export type SupportedTemplateCode = keyof typeof CONFIG_SCHEMAS;

export function isSupportedTemplate(code: string): code is SupportedTemplateCode {
  return code in CONFIG_SCHEMAS;
}

export type PageConfigValidationResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; message: string };

export function validatePageConfig(
  code: "love-v1" | "love-v2" | "love-v3",
  raw: unknown,
): PageConfigValidationResult<LoveConfig>;
export function validatePageConfig(code: string, raw: unknown): PageConfigValidationResult;
export function validatePageConfig(code: string, raw: unknown): PageConfigValidationResult {
  if (!isSupportedTemplate(code)) {
    return { success: false, message: "该模板暂不支持" };
  }
  const parsed = CONFIG_SCHEMAS[code].safeParse(raw);
  return parsed.success
    ? { success: true, data: parsed.data }
    : { success: false, message: "页面配置不符合要求" };
}

const PUBLIC_ASSET_URL_PATTERN = /\/api\/public\/love\/[^/\s]+\/assets\/([a-z0-9]+)/g;
const ADMIN_ASSET_URL_PATTERN = /\/api\/admin\/assets\/([a-z0-9]+)\/content/g;

function collectAssetIds(value: unknown, ids: Set<string>): void {
  if (typeof value === "string") {
    for (const pattern of [PUBLIC_ASSET_URL_PATTERN, ADMIN_ASSET_URL_PATTERN]) {
      pattern.lastIndex = 0;
      for (const match of value.matchAll(pattern)) {
        if (match[1]) ids.add(match[1]);
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectAssetIds(item, ids);
    return;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) collectAssetIds(item, ids);
  }
}

/** 提取配置中引用的素材 ID（删除素材前做引用检查；同时支持旧相册结构与新模板 URL） */
export function referencedAssetIds(config: unknown): string[] {
  if (!config || typeof config !== "object") return [];
  const value = config as Record<string, unknown>;
  const ids = new Set<string>();

  for (const key of ["coverAssetId", "musicAssetId"]) {
    const id = value[key];
    if (typeof id === "string" && id) ids.add(id);
  }

  if (Array.isArray(value.photos)) {
    for (const photo of value.photos) {
      if (photo && typeof photo === "object") {
        const id = (photo as Record<string, unknown>).assetId;
        if (typeof id === "string" && id) ids.add(id);
      }
    }
  }

  collectAssetIds(value, ids);
  return [...ids];
}

/**
 * 从页面配置中摘掉某个素材的所有引用（封面、背景音乐、相册）。
 * 删除素材时用于避免页面残留指向已删文件的引用，返回是否真的改动了配置。
 */
export function removeAssetFromConfig(
  config: unknown,
  assetId: string,
): { config: Record<string, unknown>; changed: boolean } {
  if (!config || typeof config !== "object") return { config: {}, changed: false };

  const value = { ...(config as Record<string, unknown>) };
  let changed = false;

  if (value.coverAssetId === assetId) {
    value.coverAssetId = null;
    changed = true;
  }
  if (value.musicAssetId === assetId) {
    value.musicAssetId = null;
    changed = true;
  }

  if (Array.isArray(value.photos)) {
    const kept = value.photos.filter((photo) => {
      if (!photo || typeof photo !== "object") return true;
      return (photo as Record<string, unknown>).assetId !== assetId;
    });
    if (kept.length !== value.photos.length) {
      value.photos = kept;
      changed = true;
    }
  }

  return { config: value, changed };
}

/** 创建网页时的初始配置：只带必填的称呼与起始日，其余留给编辑页补充 */
export function initialLoveConfig(
  partnerA: string,
  partnerB: string,
  startDate: string,
): LoveConfig {
  return loveConfigSchema.parse({
    partnerA,
    partnerB,
    startDate,
    letter: "",
    ending: "",
    coverAssetId: null,
    musicAssetId: null,
    photos: [],
    timeline: [],
    facts: [],
    wishes: [],
    heartbeats: [],
  });
}
