import { z } from "zod";
import { optionalText, paginationQuerySchema } from "./common.schema";

/** 订单状态取值，与 Prisma 枚举一一对应（服务端 Enum 仍是最终真值） */
export const ORDER_STATUS_VALUES = [
  "PENDING",
  "ASSET_PENDING",
  "ASSET_COLLECTED",
  "PRODUCING",
  "REVIEWING",
  "TO_DELIVER",
  "COMPLETED",
  "CANCELLED",
  "AFTER_SALES",
] as const;

export const orderStatusSchema = z.enum(ORDER_STATUS_VALUES);

/** 金额上限 10 万元（分），防止误输入把 100 打成 100000000 */
export const MAX_AMOUNT_CENTS = 10_000_000;

const amountCents = z
  .number()
  .int("金额必须是整数分")
  .min(0, "金额不能为负数")
  .max(MAX_AMOUNT_CENTS, "金额超出合理范围");

export const orderCreateSchema = z.object({
  customerId: z.string().trim().min(1, "请选择客户"),
  title: optionalText(120, "订单标题"),
  amountCents,
  packageDays: z.number().int().min(1, "套餐天数至少 1 天").max(3650).nullable().optional(),
  note: optionalText(2000, "备注"),
});

export const orderUpdateSchema = z
  .object({
    title: optionalText(120, "订单标题"),
    amountCents: amountCents.optional(),
    packageDays: z.number().int().min(1).max(3650).nullable().optional(),
    note: optionalText(2000, "备注"),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "没有需要保存的修改",
  });

export const orderTransitionSchema = z.object({
  to: orderStatusSchema,
  note: optionalText(500, "变更备注"),
});

export const orderQuerySchema = paginationQuerySchema.extend({
  q: optionalText(64, "搜索关键词"),
  status: orderStatusSchema.optional(),
  customerId: z.string().trim().min(1).optional(),
});

export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;
export type OrderTransitionInput = z.infer<typeof orderTransitionSchema>;
