import { describe, expect, it } from "vitest";
import { SLUG_LENGTH, generateSlug, isSlug } from "@/server/utils/slug";

describe("slug · 生成规则", () => {
  it("默认长度 22 且只含 base62 字符", () => {
    const slug = generateSlug();
    expect(slug).toHaveLength(SLUG_LENGTH);
    expect(slug).toMatch(/^[0-9A-Za-z]{22}$/);
    expect(isSlug(slug)).toBe(true);
  });

  it("批量生成无重复", () => {
    const set = new Set(Array.from({ length: 2000 }, () => generateSlug()));
    expect(set.size).toBe(2000);
  });

  it("支持自定义长度", () => {
    expect(generateSlug(32)).toHaveLength(32);
  });

  it("非法长度直接抛错", () => {
    expect(() => generateSlug(0)).toThrow(RangeError);
    expect(() => generateSlug(-1)).toThrow(RangeError);
  });
});

describe("slug · 形态校验", () => {
  it("拒绝长度不符", () => {
    expect(isSlug("abc")).toBe(false);
    expect(isSlug("a".repeat(21))).toBe(false);
    expect(isSlug("a".repeat(23))).toBe(false);
  });

  it("拒绝特殊字符与空白", () => {
    expect(isSlug("abcdefghijklmnopqrstu-")).toBe(false);
    expect(isSlug("abcdefghijklmnopqrstu/")).toBe(false);
    expect(isSlug("abcdefghijklmnopqrstu ")).toBe(false);
  });
});
