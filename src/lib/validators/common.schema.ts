import { z } from "zod";

/** 列表接口通用分页参数（与 server/utils/pagination 保持一致的上限） */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

/** 可空文本：空字符串统一转成 undefined，避免把 "" 写进数据库 */
export function optionalText(max: number, label = "内容") {
  return z
    .string()
    .trim()
    .max(max, `${label}最多 ${max} 个字符`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));
}

/** 路由参数里的资源 ID：cuid 只含小写字母与数字，长度固定区间 */
export const resourceIdSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]{10,40}$/, "资源 ID 不合法");
