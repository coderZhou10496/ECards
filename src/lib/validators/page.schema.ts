import { z } from "zod";
import { optionalText, paginationQuerySchema } from "./common.schema";

const dateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式必须为 YYYY-MM-DD");

/** 创建网页：一单只能一页，由数据库唯一约束兜底 */
export const pageCreateSchema = z
  .object({
    orderId: z.string().trim().min(1, "请选择关联订单"),
    /** 新版模板可自动生成默认标题；不传时由服务按客户资料生成 */
    title: z.string().trim().min(1, "请填写网页标题").max(120).optional(),
    /** 不传则使用订单已选模板；旧版模板兼容显式传入 */
    templateCode: z.string().trim().min(1).max(48).optional(),
    /** 旧版 love-v1~v3 创建网页时需要；新版模板由客户资料自动生成 */
    partnerA: z.string().trim().min(1, "请填写第一位称呼").max(20).optional(),
    partnerB: z.string().trim().min(1, "请填写第二位称呼").max(20).optional(),
    startDate: dateOnly.optional(),
    /** 套餐天数（与自定义到期日二选一） */
    packageDays: z.number().int().min(1).max(3650).optional(),
    /** 自定义到期日：按当天 23:59:59 失效 */
    expireAt: dateOnly.optional(),
    /** 生效日期：留空=创建即生效；未来日期则在发布后，到该日 0 点才对外开启 */
    effectiveFrom: dateOnly.optional(),
  })
  .refine((value) => value.packageDays !== undefined || value.expireAt !== undefined, {
    message: "请选择套餐天数或自定义到期日",
    path: ["packageDays"],
  });

export const pageUpdateSchema = z
  .object({
    title: z.string().trim().min(1, "请填写网页标题").max(120).optional(),
    /** 结构由模板决定，进入 service 后按模板校验 */
    config: z.unknown().optional(),
    /** 允许调整生效日期（早于到期时间），用于「明天再开放」这类排期 */
    effectiveFrom: dateOnly.optional(),
    /** 允许调整到期日（按当天 23:59:59 失效），用于已到期网页续期后再发布 */
    expireAt: dateOnly.optional(),
  })
  .refine(
    (value) =>
      value.title !== undefined ||
      value.config !== undefined ||
      value.effectiveFrom !== undefined ||
      value.expireAt !== undefined,
    { message: "没有需要保存的修改" },
  );

/** 网页发布/下架/归档/恢复：动作码固定，不接受任意状态字符串 */
export const pageStatusActionSchema = z.object({
  action: z.enum(["publish", "unpublish", "archive", "restore"]),
  note: optionalText(200, "备注"),
});

export const pageQuerySchema = paginationQuerySchema.extend({
  q: optionalText(64, "搜索关键词"),
  status: z.enum(["DRAFT", "PUBLISHED", "EXPIRED", "ARCHIVED"]).optional(),
  customerId: z.string().trim().min(1).optional(),
});

export const assetQuerySchema = z
  .object({
    pageId: z.string().trim().min(1).optional(),
    customerId: z.string().trim().min(1).optional(),
    kind: z.enum(["IMAGE", "AUDIO"]).optional(),
  })
  .refine((value) => value.pageId !== undefined || value.customerId !== undefined, {
    message: "必须指定 pageId 或 customerId",
  });

export const auditLogQuerySchema = paginationQuerySchema.extend({
  targetType: optionalText(32, "资源类型"),
  targetId: z.string().trim().min(1).optional(),
  action: optionalText(64, "动作"),
});

export type PageCreateInput = z.infer<typeof pageCreateSchema>;
export type PageUpdateInput = z.infer<typeof pageUpdateSchema>;
