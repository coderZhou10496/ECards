import { z } from "zod";
import { findBgmTrackInTheme, type MaterialBgmTheme } from "@/lib/bgm";
import { MATERIAL_COLLECTION_MAX_DAYS } from "@/lib/material-collection";
import {
  getMaterialPhotoLimit,
  MATERIAL_PHOTO_GROUPS,
  MATERIAL_TIMELINE_MAX,
  type MaterialFormKey,
  type MaterialPhotoMeta,
  type MaterialSubmissionPayload,
  type MaterialTimelineItem,
} from "@/lib/material-forms";
import { optionalText, resourceIdSchema } from "./common.schema";

/** 真实存在的日历日期（拒绝 2026-02-31 这类输入） */
function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function requiredDateOnly(label: string) {
  return z
    .string()
    .trim()
    .min(1, `请选择${label}`)
    .refine((value) => isValidDateOnly(value), "日期格式不正确，请重新选择");
}

/** 选填日期：空字符串转 undefined；只填了日期就必须是真实存在的日期 */
function optionalDateOnly(label: string) {
  return z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined))
    .refine((value) => value === undefined || isValidDateOnly(value), `${label}格式不正确，请重新选择`);
}

function buildPhotoIdsSchema(maxPhotos: number) {
  return z
    .array(resourceIdSchema)
    .max(maxPhotos, `最多上传 ${maxPhotos} 张照片`)
    .refine((ids) => new Set(ids).size === ids.length, "照片列表中存在重复项")
    .default([]);
}

function captionSchema(max: number) {
  return z
    .string()
    .trim()
    .max(max, `照片配文最多 ${max} 个汉字`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));
}

const legacyPhotoGroupSchema = z
  .string()
  .optional()
  .transform((value) => (value === "other" ? undefined : value))
  .pipe(z.enum(MATERIAL_PHOTO_GROUPS).optional());

function buildPhotoMetaSchema(captionMax: number, legacy = false) {
  return z.object({
    photoId: resourceIdSchema,
    group: legacy
      ? legacyPhotoGroupSchema
      : z.enum(MATERIAL_PHOTO_GROUPS).optional(),
    caption: captionSchema(captionMax),
    location: optionalText(40, "旅行地点"),
    date: optionalDateOnly("旅行日期"),
  });
}

function buildPhotosMetaSchema(captionMax: number, legacy = false, maxPhotos = 30) {
  return z
    .array(buildPhotoMetaSchema(captionMax, legacy))
    .max(maxPhotos, `最多填写 ${maxPhotos} 张照片的说明`)
    .optional()
    .transform((items) => {
      if (!items || items.length === 0) return undefined;
      const cleaned = items
        .map((item) => {
          const meta: MaterialPhotoMeta = { photoId: item.photoId };
          if (item.group) meta.group = item.group;
          if (item.caption) meta.caption = item.caption;
          if (item.location) meta.location = item.location;
          if (item.date) meta.date = item.date;
          return meta;
        })
        .filter(
          (item) =>
            item.group !== undefined ||
            item.caption !== undefined ||
            item.location !== undefined ||
            item.date !== undefined,
        );
      return cleaned.length > 0 ? cleaned : undefined;
    });
}

/** 新提交的照片配文最多 30 个汉字 */
const legacyPhotosMetaSchema = buildPhotosMetaSchema(60, true);

/** 时间轴日期允许留空：记不清具体日期时只写标题，模板不会虚构日期 */
const timelineItemSchema = z.object({
  date: optionalDateOnly("时间轴日期"),
  title: z
    .string()
    .trim()
    .min(1, "请填写事件标题")
    .max(40, "事件标题最多 40 个字符"),
  description: optionalText(160, "事件描述"),
});

const timelineSchema = z
  .array(timelineItemSchema)
  .max(MATERIAL_TIMELINE_MAX, `最多填写 ${MATERIAL_TIMELINE_MAX} 个重要时刻`)
  .optional()
  .transform((items) =>
    items && items.length > 0 ? (items as MaterialTimelineItem[]) : undefined,
  );

/** 背景音乐选项：默认不选择；只接受当前主题曲库中的曲目 ID */
function bgmKeySchema(theme: MaterialBgmTheme) {
  return z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined))
    .refine(
      (value) => value === undefined || Boolean(findBgmTrackInTheme(theme, value)),
      "请选择有效的背景音乐",
    );
}

/** 所有主题共用的基础字段 */
const baseFields = {
  musicStyle: z.enum(["A", "B", "C"]).optional(),
  yourName: z
    .string()
    .trim()
    .min(1, "请填写你的称呼")
    .max(32, "你的称呼最多 32 个字符"),
  senderName: z
    .string()
    .trim()
    .min(1, "请填写网页里你的名字")
    .max(20, "网页里你的名字最多 20 个字符"),
  recipientName: z
    .string()
    .trim()
    .min(1, "请填写网页里 TA 的名字")
    .max(20, "网页里 TA 的名字最多 20 个字符"),
  firstMeetingDate: optionalDateOnly("初次相遇日期"),
  story: optionalText(1500, "你们的故事"),
  extraNote: optionalText(800, "其他补充"),
};

/**
 * 恋爱纪念日（LOVE）：在一起纪念日必填，可填相遇日期、故事、情话、重要时刻时间轴、
 * 结尾祝福、照片分组/配文/地点/日期与封面。
 * 对应模板：love-v4 / love-v5（同一主题共用一份表单）。
 */
export const materialLoveFormSchema = z.object({
  ...baseFields,
  musicKey: bgmKeySchema("LOVE"),
  importantDate: requiredDateOnly("在一起纪念日"),
  message: optionalText(1500, "想说的话"),
  timeline: timelineSchema,
  ending: optionalText(200, "结尾祝福"),
});

/**
 * 恋爱表白（PROPOSAL）：正式告白正文必填；可填相识故事、心动瞬间、完整告白信、
 * 初次相遇日期与写信日期；不采集恋爱纪念日、时间轴与结尾祝福
 * （纪念日由表白成功页上客户自行选择，不是必填资料）。
 */
export const materialProposalFormSchema = z.object({
  ...baseFields,
  musicKey: bgmKeySchema("PROPOSAL"),
  message: z
    .string()
    .trim()
    .min(1, "请填写想对 TA 说的表白正文")
    .max(2000, "表白正文最多 2000 个字符"),
  heartbeatMoments: optionalText(1500, "心动瞬间"),
  heartbeatMomentsItems: z
    .array(z.string().trim().max(240, "每张照片的心动瞬间文案最多 240 个字符"))
    .max(6, "心动瞬间文案最多填写 6 组")
    .optional(),
  feelings: optionalText(1500, "心意独白"),
  preparation: optionalText(1500, "告白准备故事"),
  preparationStories: z
    .array(z.string().trim().max(500, "每张照片的告白准备故事最多 500 个字符"))
    .max(3, "告白准备故事最多填写 3 组")
    .optional(),
  ending: optionalText(300, "结尾祝福"),
  letter: optionalText(4000, "完整告白信"),
  letterDate: optionalDateOnly("写信日期"),
});

/** 照片引用校验：封面、照片说明的 photoId 必须属于本次提交的 photoIds */
function checkPhotoReferences(
  value: {
    photoIds: string[];
    coverPhotoId?: string;
    photosMeta?: MaterialPhotoMeta[];
  },
  ctx: z.RefinementCtx,
) {
  const allowed = new Set(value.photoIds);
  if (value.coverPhotoId && !allowed.has(value.coverPhotoId)) {
    ctx.addIssue({
      code: "custom",
      path: ["coverPhotoId"],
      message: "封面照片不在本次提交的照片中，请重新选择",
    });
  }
  const seen = new Set<string>();
  value.photosMeta?.forEach((meta, index) => {
    if (!allowed.has(meta.photoId)) {
      ctx.addIssue({
        code: "custom",
        path: ["photosMeta", index, "photoId"],
        message: "照片说明引用了不存在的照片",
      });
    }
    if (seen.has(meta.photoId)) {
      ctx.addIssue({
        code: "custom",
        path: ["photosMeta", index, "photoId"],
        message: "同一张照片只能填写一条说明",
      });
    }
    seen.add(meta.photoId);
  });
}

function buildPhotoExtraFields(maxPhotos: number) {
  return {
    coverPhotoId: resourceIdSchema.optional(),
    photosMeta: buildPhotosMetaSchema(30, false, maxPhotos),
  };
}

/** 客户提交资料：表单字段 + 已上传照片 ID 顺序（按主题照片上限、不允许重复） */
const LOVE_PHOTO_LIMIT = getMaterialPhotoLimit("LOVE");
const PROPOSAL_PHOTO_LIMIT = getMaterialPhotoLimit("PROPOSAL");

const materialLoveSubmissionBase = materialLoveFormSchema.extend({
  photoIds: buildPhotoIdsSchema(LOVE_PHOTO_LIMIT),
  ...buildPhotoExtraFields(LOVE_PHOTO_LIMIT),
});

const materialProposalSubmissionBase = materialProposalFormSchema.extend({
  photoIds: buildPhotoIdsSchema(PROPOSAL_PHOTO_LIMIT),
  ...buildPhotoExtraFields(PROPOSAL_PHOTO_LIMIT),
});

export const materialLoveSubmissionSchema =
  materialLoveSubmissionBase.superRefine(checkPhotoReferences);

export const materialProposalSubmissionSchema =
  materialProposalSubmissionBase.superRefine(checkPhotoReferences);

const MATERIAL_FORM_SCHEMAS = {
  LOVE: materialLoveFormSchema,
  PROPOSAL: materialProposalFormSchema,
} satisfies Record<MaterialFormKey, z.ZodType>;

const MATERIAL_SUBMISSION_SCHEMAS = {
  LOVE: materialLoveSubmissionSchema,
  PROPOSAL: materialProposalSubmissionSchema,
} satisfies Record<MaterialFormKey, z.ZodType>;

/**
 * 历史兼容：最初的通用资料表里「重要日子」是可选的。
 * 仅用于读取已落库 data 时的回退解析，不用于接收新提交。
 */
const legacyDateSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) =>
    value && value.length > 0 && isValidDateOnly(value) ? value : undefined,
  );

export const materialLegacySubmissionSchema = materialLoveSubmissionBase
  .extend({
    importantDate: legacyDateSchema,
    photosMeta: legacyPhotosMetaSchema,
  })
  .superRefine(checkPhotoReferences);

/** 读取落库 data：先按当前 formKey 的严格规则解析，失败后兼容历史通用表单 */
export function parseStoredMaterialSubmission(
  formKey: MaterialFormKey,
  raw: unknown,
): MaterialSubmissionPayload | null {
  const strict = getMaterialSubmissionSchema(formKey).safeParse(raw);
  if (strict.success) return strict.data as MaterialSubmissionPayload;
  const legacy = materialLegacySubmissionSchema.safeParse(raw);
  return legacy.success ? (legacy.data as MaterialSubmissionPayload) : null;
}

export function getMaterialFormSchema(formKey: MaterialFormKey) {
  return MATERIAL_FORM_SCHEMAS[formKey];
}

export function getMaterialSubmissionSchema(formKey: MaterialFormKey) {
  return MATERIAL_SUBMISSION_SCHEMAS[formKey];
}

export type MaterialValidationResult =
  | { success: true; data: MaterialSubmissionPayload }
  | { success: false; fieldErrors: Record<string, string>; message: string };

/**
 * 前后端共用的按主题校验：
 * - 客户填写页在提交前调用，直接把错误定位到字段；
 * - 服务端在落库前调用，永不信任客户端传回的 formKey 或字段。
 */
export function validateMaterialSubmission(
  formKey: MaterialFormKey,
  raw: unknown,
): MaterialValidationResult {
  const parsed = getMaterialSubmissionSchema(formKey).safeParse(raw);
  if (parsed.success) {
    return { success: true, data: parsed.data as MaterialSubmissionPayload };
  }
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path.join(".") || "(root)";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return {
    success: false,
    fieldErrors,
    message: parsed.error.issues[0]?.message ?? "资料填写不完整，请检查后再提交",
  };
}

export type MaterialLoveFormInput = z.infer<typeof materialLoveFormSchema>;
export type MaterialProposalFormInput = z.infer<typeof materialProposalFormSchema>;
export type MaterialSubmissionInput = z.infer<typeof materialLoveSubmissionSchema>;

/** 后台生成/重新生成收集链接：有效期 1–30 天，不传默认 7 天 */
export const materialLinkSchema = z.object({
  expiresInDays: z
    .number()
    .int("有效期必须是整数天")
    .min(1, "有效期至少 1 天")
    .max(MATERIAL_COLLECTION_MAX_DAYS, `有效期最多 ${MATERIAL_COLLECTION_MAX_DAYS} 天`)
    .optional(),
});

/** 后台确认资料 / 重新开放修改 */
export const materialStatusActionSchema = z.object({
  action: z.enum(["confirm", "reopen"], {
    message: "操作类型不正确",
  }),
});
