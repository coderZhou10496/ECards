import { z } from "zod";
import { optionalText, paginationQuerySchema } from "./common.schema";
import {
  ANNIVERSARY_MAX_DAYS,
  ANNIVERSARY_UNITS,
  isValidAnniversaryTarget,
} from "@/lib/anniversary-target";

/** 订单状态取值，与 Prisma 枚举一一对应（服务端 Enum 仍是最终真值） */
export const ORDER_STATUS_VALUES = [
  "PENDING",
  "PRODUCING",
  "TO_DELIVER",
  "COMPLETED",
  "CANCELLED",
] as const;

export const orderStatusSchema = z.enum(ORDER_STATUS_VALUES);

/** 金额上限 10 万元（分），防止误输入把 100 打成 100000000 */
export const MAX_AMOUNT_CENTS = 10_000_000;

const amountCents = z
  .number()
  .int("金额必须是整数分")
  .min(0, "金额不能为负数")
  .max(MAX_AMOUNT_CENTS, "金额超出合理范围");

const anniversaryFields = {
  /** 恋爱纪念日模板的目标：按周年（YEARS）或在一起第几天（DAYS）；不传默认一周年 */
  anniversaryUnit: z.enum(ANNIVERSARY_UNITS).optional(),
  anniversaryValue: z
    .number()
    .int("纪念日数值必须是整数")
    .min(1, "纪念日数值至少为 1")
    .max(ANNIVERSARY_MAX_DAYS, "纪念日数值超出合理范围")
    .optional(),
};

function checkAnniversaryPair(
  value: { anniversaryUnit?: string; anniversaryValue?: number },
  ctx: z.RefinementCtx,
) {
  const hasUnit = value.anniversaryUnit !== undefined;
  const hasValue = value.anniversaryValue !== undefined;
  if (hasUnit !== hasValue) {
    ctx.addIssue({
      code: "custom",
      path: ["anniversaryValue"],
      message: "请完整选择纪念日目标",
    });
    return;
  }
  if (hasUnit && hasValue && !isValidAnniversaryTarget(value.anniversaryUnit, value.anniversaryValue)) {
    ctx.addIssue({
      code: "custom",
      path: ["anniversaryValue"],
      message:
        value.anniversaryUnit === "YEARS"
          ? "周年数需在 1–100 之间"
          : `自定义天数需在 1–${ANNIVERSARY_MAX_DAYS} 之间`,
    });
  }
}

export const orderCreateSchema = z
  .object({
    customerId: z.string().trim().min(1, "请选择客户"),
    /** 网页模板编码：决定后续资料收集表单的主题（LOVE / PROPOSAL） */
    templateCode: z.string().trim().min(1, "请选择网页模板"),
    ...anniversaryFields,
    title: optionalText(120, "订单标题"),
    amountCents,
    note: optionalText(2000, "备注"),
  })
  .superRefine(checkAnniversaryPair);

export const orderUpdateSchema = z
  .object({
    /** 允许在客户提交资料前更换模板；同主题内换风格不改变资料表单 */
    templateCode: z.string().trim().min(1, "请选择网页模板").optional(),
    ...anniversaryFields,
    title: optionalText(120, "订单标题"),
    amountCents: amountCents.optional(),
    note: optionalText(2000, "备注"),
  })
  .superRefine(checkAnniversaryPair)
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
