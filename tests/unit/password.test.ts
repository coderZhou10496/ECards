import { describe, expect, it } from "vitest";
import { checkPasswordStrength, hashPassword, verifyPassword } from "@/server/auth/password";

describe("密码哈希（Argon2id）", () => {
  it("同一密码两次哈希结果不同（含随机盐）", async () => {
    const plain = "ShiYu@2026!demo";
    const [a, b] = await Promise.all([hashPassword(plain), hashPassword(plain)]);
    expect(a).not.toBe(b);
    expect(a.startsWith("$argon2id$")).toBe(true);
  });

  it("正确密码校验通过，错误密码校验失败", async () => {
    const plain = "ShiYu@2026!demo";
    const hashed = await hashPassword(plain);

    await expect(verifyPassword(hashed, plain)).resolves.toBe(true);
    await expect(verifyPassword(hashed, "ShiYu@2026!demo2")).resolves.toBe(false);
  });

  it("哈希损坏时返回 false 而不是抛错", async () => {
    await expect(verifyPassword("not-a-hash", "whatever")).resolves.toBe(false);
  });

  it("长度不足直接拒绝", async () => {
    await expect(hashPassword("short")).rejects.toBeInstanceOf(RangeError);
  });
});

describe("密码强度", () => {
  it("长度不足不通过", () => {
    expect(checkPasswordStrength("a1").ok).toBe(false);
  });

  it("仅单一字符类别不通过", () => {
    expect(checkPasswordStrength("aaaaaaaaaaaa").reason).toContain("至少两类");
  });

  it("字母 + 数字通过", () => {
    expect(checkPasswordStrength("ecards2026").ok).toBe(true);
  });

  it("含符号也通过", () => {
    expect(checkPasswordStrength("Ec@rds-2026").ok).toBe(true);
  });
});
