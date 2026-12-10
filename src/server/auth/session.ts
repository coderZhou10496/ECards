import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { serverEnv } from "@/lib/env";
import { prisma } from "@/server/db";
import type { AdminModel } from "@/server/db/generated/models";

/** 与 NextResponse.cookies.set 兼容的 Cookie 结构（避免依赖内部类型路径） */
export type SessionCookie = {
  name: string;
  value: string;
  httpOnly: boolean;
  sameSite: "lax";
  secure: boolean;
  path: string;
  expires?: Date;
  maxAge?: number;
};

/**
 * 会话机制：数据库会话 + 不透明随机令牌。
 * - Cookie 只保存随机串；数据库只保存 HMAC-SHA256(AUTH_SECRET, token)
 * - 数据库泄露也无法反推令牌；会话可即时撤销（JWT 做不到）
 */

const TOKEN_BYTES = 32;

export function generateSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHmac("sha256", serverEnv().AUTH_SECRET).update(token).digest("hex");
}

function isSecureContext(): boolean {
  // Cookie 是否加 Secure 由真实访问地址决定：HTTPS 才加，否则本地 http 无法登录
  return serverEnv().ADMIN_URL.startsWith("https://");
}

export function buildSessionCookie(token: string, expiresAt: Date): SessionCookie {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureContext(),
    path: "/",
    expires: expiresAt,
  };
}

export function buildClearedSessionCookie(): SessionCookie {
  return {
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureContext(),
    path: "/",
    maxAge: 0,
  };
}

export type CreatedSession = { token: string; sessionId: string; expiresAt: Date };

export async function createSession(
  adminId: string,
  meta: { ip?: string; userAgent?: string } = {},
): Promise<CreatedSession> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + serverEnv().SESSION_TTL_HOURS * 60 * 60 * 1000);

  const session = await prisma.session.create({
    data: {
      adminId,
      tokenHash: hashSessionToken(token),
      expiresAt,
      ip: meta.ip?.slice(0, 45),
      userAgent: meta.userAgent?.slice(0, 255),
    },
    select: { id: true },
  });

  return { token, sessionId: session.id, expiresAt };
}

export type ResolvedSession = { admin: AdminModel; sessionId: string };

/** 校验令牌：不存在 / 已撤销 / 已过期 / 账号被停用 一律视为未登录 */
export async function resolveSession(token: string): Promise<ResolvedSession | null> {
  if (!token || token.length < 20) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { admin: true },
  });

  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (session.admin.status !== "ACTIVE") return null;

  // 轻量活跃时间更新，避免每个请求都写库
  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    void prisma.session
      .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
      .catch(() => undefined);
  }

  return { admin: session.admin, sessionId: session.id };
}

export async function revokeSessionByToken(token: string): Promise<void> {
  await prisma.session.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** 撤销该管理员的其它会话（改密后强制其它设备重新登录） */
export async function revokeOtherSessions(adminId: string, keepSessionId: string): Promise<number> {
  const result = await prisma.session.updateMany({
    where: { adminId, revokedAt: null, id: { not: keepSessionId } },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

/** 比较两个等长字符串，避免时序侧信道 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
