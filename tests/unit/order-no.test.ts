import { describe, expect, it } from "vitest";
import { generateOrderNo, isOrderNo } from "@/server/utils/order-no";

describe("订单号", () => {
  it("格式为 SY + 8 位日期 + 6 位 base32", () => {
    const orderNo = generateOrderNo(new Date("2026-12-09T02:00:00.000Z"));
    expect(orderNo).toMatch(/^SY20261209[2-9A-HJ-NP-Z]{6}$/);
    expect(isOrderNo(orderNo)).toBe(true);
  });

  it("按上海时区取日期（UTC 16:30 属于次日）", () => {
    const orderNo = generateOrderNo(new Date("2026-12-09T16:30:00.000Z"));
    expect(orderNo.slice(2, 10)).toBe("20261210");
  });

  it("批量生成无重复", () => {
    const set = new Set(Array.from({ length: 3000 }, () => generateOrderNo()));
    expect(set.size).toBe(3000);
  });

  it("拒绝非法订单号", () => {
    expect(isOrderNo("SY20261209ABCDEI")).toBe(false); // 字母 I 不在字母表内
    expect(isOrderNo("XX20261209ABCDEF")).toBe(false); // 前缀错误
    expect(isOrderNo("SY20261209123456")).toBe(false); // 数字 1 不在字母表内
  });
});
