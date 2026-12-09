import { z } from "zod";
import { optionalText, paginationQuerySchema } from "./common.schema";

const phone = z
  .string()
  .trim()
  .refine((value) => value === "" || /^1[3-9]\d{9}$/.test(value), "手机号格式不正确")
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, "请填写客户称呼").max(64, "客户称呼最多 64 个字符"),
  phone,
  wechat: optionalText(64, "微信号"),
  note: optionalText(1000, "备注"),
});

export const customerUpdateSchema = customerCreateSchema
  .partial()
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "没有需要保存的修改",
  });

export const customerQuerySchema = paginationQuerySchema.extend({
  q: optionalText(64, "搜索关键词"),
});

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;
