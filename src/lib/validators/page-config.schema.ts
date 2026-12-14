import { z } from "zod";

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
  photos: z.array(photoItemSchema).max(20, "最多 20 张照片").default([]),
  timeline: z.array(timelineItemSchema).max(30, "最多 30 个时间轴节点").default([]),
});

export type LoveConfig = z.infer<typeof loveConfigSchema>;
export type TimelineItem = z.infer<typeof timelineItemSchema>;
export type PhotoItem = z.infer<typeof photoItemSchema>;

/** 模板编码 → 配置校验器；新增主题时在这里登记，避免未校验的 JSON 入库 */
export const CONFIG_SCHEMAS = {
  "love-v1": loveConfigSchema,
} as const;

export type SupportedTemplateCode = keyof typeof CONFIG_SCHEMAS;

export function isSupportedTemplate(code: string): code is SupportedTemplateCode {
  return code in CONFIG_SCHEMAS;
}

export function validatePageConfig(code: string, raw: unknown) {
  if (!isSupportedTemplate(code)) {
    return { success: false as const, message: "该模板暂不支持，MVP 仅开放恋爱纪念日模板" };
  }
  const parsed = CONFIG_SCHEMAS[code].safeParse(raw);
  return parsed.success
    ? { success: true as const, data: parsed.data }
    : { success: false as const, message: "页面配置不符合要求" };
}

/** 提取配置中引用的素材 ID（删除素材前做引用检查） */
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
  });
}
