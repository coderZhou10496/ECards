import { describe, expect, it } from "vitest";
import { centsToYuan, formatCents, parseYuanToCents } from "@/lib/money";
import { customerCreateSchema, customerQuerySchema } from "@/lib/validators/customer.schema";
import { orderCreateSchema } from "@/lib/validators/order.schema";

describe("金额换算", () => {
  it("元转分：整数与两位小数", () => {
    expect(parseYuanToCents("0")).toBe(0);
    expect(parseYuanToCents("1")).toBe(100);
    expect(parseYuanToCents("299")).toBe(29900);
    expect(parseYuanToCents("299.9")).toBe(29990);
    expect(parseYuanToCents("299.99")).toBe(29999);
    expect(parseYuanToCents(" 18.50 ")).toBe(1850);
  });

  it("拒绝非法金额格式", () => {
    expect(parseYuanToCents("")).toBeNull();
    expect(parseYuanToCents("-1")).toBeNull();
    expect(parseYuanToCents("1.234")).toBeNull();
    expect(parseYuanToCents("1,299")).toBeNull();
    expect(parseYuanToCents("¥299")).toBeNull();
    expect(parseYuanToCents("abc")).toBeNull();
  });

  it("分转元与展示格式", () => {
    expect(centsToYuan(29999)).toBe("299.99");
    expect(centsToYuan(0)).toBe("0.00");
    expect(formatCents(129900)).toBe("¥1,299.00");
    expect(formatCents(5)).toBe("¥0.05");
  });
});

describe("客户入参校验", () => {
  it("空手机号视为未填写，不报错", () => {
    const parsed = customerCreateSchema.parse({ name: "林先生", phone: "", wechat: "" });
    expect(parsed.phone).toBeUndefined();
    expect(parsed.wechat).toBeUndefined();
  });

  it("非法手机号被拒绝", () => {
    expect(customerCreateSchema.safeParse({ name: "林先生", phone: "12345" }).success).toBe(false);
  });

  it("空搜索关键词被转换成 undefined", () => {
    const parsed = customerQuerySchema.parse({ q: "" });
    expect(parsed.q).toBeUndefined();
  });
});

describe("订单入参校验", () => {
  it("金额必须是整数分且不超过上限", () => {
    expect(orderCreateSchema.safeParse({ customerId: "c1", amountCents: 29900 }).success).toBe(
      true,
    );
    expect(orderCreateSchema.safeParse({ customerId: "c1", amountCents: 299.5 }).success).toBe(
      false,
    );
    expect(orderCreateSchema.safeParse({ customerId: "c1", amountCents: 10_000_001 }).success).toBe(
      false,
    );
    expect(orderCreateSchema.safeParse({ customerId: "c1", amountCents: -1 }).success).toBe(false);
  });

  it("必须有客户 ID", () => {
    expect(orderCreateSchema.safeParse({ customerId: "", amountCents: 100 }).success).toBe(false);
  });
});
