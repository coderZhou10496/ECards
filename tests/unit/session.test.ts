import { describe, expect, it } from "vitest";
import {
  buildClearedSessionCookie,
  buildSessionCookie,
  generateSessionToken,
  hashSessionToken,
  safeEqual,
} from "@/server/auth/session";

describe("会话令牌", () => {
  it("默认 32 字节随机串，base64url 长度 43 位", () => {
    const token = generateSessionToken();
    expect(token).toHaveLength(43);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("批量生成不重复", () => {
    const set = new Set(Array.from({ length: 1_000 }, () => generateSessionToken()));
    expect(set.size).toBe(1_000);
  });

  it("哈希稳定且不可逆（64 位十六进制）", () => {
    const token = generateSessionToken();
    const hash = hashSessionToken(token);

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
    expect(hashSessionToken(generateSessionToken())).not.toBe(hash);
  });

  it("Cookie 属性满足安全要求", () => {
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const cookie = buildSessionCookie("token-value", expiresAt);

    expect(cookie.name).toBe("ecards_session");
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("lax");
    expect(cookie.path).toBe("/");
    expect(cookie.expires).toBe(expiresAt);
    // 本地开发为 http，Secure 必须关闭，否则浏览器不会保存 Cookie
    expect(cookie.secure).toBe(false);
  });

  it("清除 Cookie 使用 maxAge=0", () => {
    const cookie = buildClearedSessionCookie();
    expect(cookie.value).toBe("");
    expect(cookie.maxAge).toBe(0);
  });

  it("safeEqual 仅对完全相同的字符串返回 true", () => {
    expect(safeEqual("abc123", "abc123")).toBe(true);
    expect(safeEqual("abc123", "abc124")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
