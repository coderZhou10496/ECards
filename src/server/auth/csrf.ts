import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "@/lib/constants";
import { serverEnv } from "@/lib/env";
import { Errors } from "@/server/utils/errors";
import { safeEqual, type SessionCookie } from "./session";

/**
 * CSRF 防护分两层：
 * 1) 同源校验：所有写操作要求 Origin（或 Sec-Fetch-Site）与服务端一致
 * 2) 双提交令牌：Cookie 中的随机串必须与请求头 x-csrf-token 完全一致
 * 两层都不依赖前端「隐藏按钮」，属于服务端强制校验。
 */

export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

export function buildCsrfCookie(token: string, expiresAt: Date): SessionCookie {
  return {
    name: CSRF_COOKIE_NAME,
    value: token,
    // 必须允许前端读取，用于放入请求头；本身不含任何凭据信息
    httpOnly: false,
    sameSite: "lax",
    // 后台可能部署在独立子域（admin.shiyuweb.cn），Secure 判断以 ADMIN_URL 为准
    secure: serverEnv().ADMIN_URL.startsWith("https://"),
    path: "/",
    expires: expiresAt,
  };
}

export function buildClearedCsrfCookie(): SessionCookie {
  return {
    name: CSRF_COOKIE_NAME,
    value: "",
    httpOnly: false,
    sameSite: "lax",
    // 后台可能部署在独立子域（admin.shiyuweb.cn），Secure 判断以 ADMIN_URL 为准
    secure: serverEnv().ADMIN_URL.startsWith("https://"),
    path: "/",
    maxAge: 0,
  };
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function assertSameOrigin(request: Request): void {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return;

  // 同源校验以「后台域名」为准：管理接口只应在 admin 域被调用
  const expected = new URL(serverEnv().ADMIN_URL).origin;
  const origin = request.headers.get("origin");

  if (origin) {
    if (origin !== expected) {
      throw Errors.forbidden("请求来源校验失败");
    }
    return;
  }

  // 某些同源表单提交不带 Origin，退化为 Sec-Fetch-Site 判断
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return;

  throw Errors.forbidden("请求来源校验失败");
}

export async function assertCsrf(request: Request): Promise<void> {
  assertSameOrigin(request);

  const store = await cookies();
  const cookieToken = store.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = request.headers.get(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    throw Errors.forbidden("安全校验失败，请刷新页面后重试");
  }
}
