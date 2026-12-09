import "server-only";
import { randomBytes } from "node:crypto";
import { LOGIN_RATE_LIMIT } from "@/lib/constants";
import type { ChangePasswordInput, LoginInput } from "@/lib/validators/auth.schema";
import { checkPasswordStrength, hashPassword, verifyPassword } from "@/server/auth/password";
import { consume } from "@/server/auth/rate-limit";
import {
  createSession,
  revokeOtherSessions,
  revokeSessionByToken,
  type CreatedSession,
} from "@/server/auth/session";
import type { AuthContext } from "@/server/auth/guard";
import { prisma } from "@/server/db";
import { AppError, Errors } from "@/server/utils/errors";
import { logger } from "@/server/utils/logger";
import type { RequestMeta } from "@/server/utils/request";
import { AUDIT_ACTIONS, writeAudit } from "./audit.service";

export type { RequestMeta };

export type LoginResult = {
  admin: { id: string; username: string; displayName: string | null; mustChangePassword: boolean };
  session: CreatedSession;
};

/** 占位哈希：账号不存在时也执行一次同等开销的校验，避免通过响应时间枚举账号 */
let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword(randomBytes(16).toString("hex"));
  return dummyHashPromise;
}

/**
 * 管理员登录。
 * 失败处理顺序：来源限流 → 账号锁定 → 密码校验，错误文案对外统一。
 */
export async function login(input: LoginInput, meta: RequestMeta): Promise<LoginResult> {
  const username = input.username.trim();
  const limiterKey = `login:${meta.ip}:${username.toLowerCase()}`;

  const limit = consume(limiterKey, LOGIN_RATE_LIMIT.maxAttempts, LOGIN_RATE_LIMIT.windowMs);
  if (!limit.allowed) {
    await writeAudit({
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      targetType: "ADMIN",
      targetId: null,
      result: "FAILURE",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { username, reason: "RATE_LIMITED" },
    });
    throw new AppError("RATE_LIMITED", `尝试次数过多，请 ${limit.retryAfterSeconds} 秒后再试`);
  }

  const admin = await prisma.admin.findUnique({ where: { username } });
  const now = new Date();

  if (admin?.lockedUntil && admin.lockedUntil.getTime() > now.getTime()) {
    const minutes = Math.ceil((admin.lockedUntil.getTime() - now.getTime()) / 60_000);
    await writeAudit({
      actorId: admin.id,
      actorName: admin.username,
      action: AUDIT_ACTIONS.LOGIN_LOCKED,
      targetType: "ADMIN",
      targetId: admin.id,
      result: "FAILURE",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { username, lockMinutesRemaining: minutes },
    });
    throw new AppError("RATE_LIMITED", `账号已临时锁定，请 ${minutes} 分钟后再试`);
  }

  const passwordHash = admin?.passwordHash ?? (await getDummyHash());
  const passwordValid = await verifyPassword(passwordHash, input.password);

  if (!admin || !passwordValid) {
    if (admin) {
      const failedCount = admin.failedLoginCount + 1;
      const shouldLock = failedCount >= LOGIN_RATE_LIMIT.maxAttempts;

      await prisma.admin.update({
        where: { id: admin.id },
        data: {
          failedLoginCount: failedCount,
          lockedUntil: shouldLock
            ? new Date(now.getTime() + LOGIN_RATE_LIMIT.lockMinutes * 60_000)
            : null,
        },
      });
    }

    await writeAudit({
      actorId: admin?.id ?? null,
      actorName: admin?.username ?? username,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      targetType: "ADMIN",
      targetId: admin?.id ?? null,
      result: "FAILURE",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { username, reason: "INVALID_CREDENTIALS" },
    });

    throw Errors.unauthenticated("账号或密码不正确");
  }

  if (admin.status !== "ACTIVE") {
    await writeAudit({
      actorId: admin.id,
      actorName: admin.username,
      action: AUDIT_ACTIONS.LOGIN_FAILED,
      targetType: "ADMIN",
      targetId: admin.id,
      result: "FAILURE",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { username, reason: "DISABLED" },
    });
    throw Errors.forbidden("账号已停用，请联系负责人");
  }

  const session = await createSession(admin.id, { ip: meta.ip, userAgent: meta.userAgent });

  await prisma.admin.update({
    where: { id: admin.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now },
  });

  await writeAudit({
    actorId: admin.id,
    actorName: admin.username,
    action: AUDIT_ACTIONS.LOGIN_SUCCESS,
    targetType: "ADMIN",
    targetId: admin.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  return {
    admin: {
      id: admin.id,
      username: admin.username,
      displayName: admin.displayName,
      mustChangePassword: admin.mustChangePassword,
    },
    session,
  };
}

export async function logout(token: string | null, context: AuthContext | null, meta: RequestMeta) {
  if (token) {
    await revokeSessionByToken(token);
  }

  if (context) {
    await writeAudit({
      actorId: context.admin.id,
      actorName: context.admin.username,
      action: AUDIT_ACTIONS.LOGOUT,
      targetType: "ADMIN",
      targetId: context.admin.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
  }
}

/**
 * 修改密码：校验旧密码 → 强度校验 → 更新哈希 → 撤销其它会话。
 * 当前会话保留，避免改完密码立刻被踢出。
 */
export async function changePassword(
  context: AuthContext,
  input: ChangePasswordInput,
  meta: RequestMeta,
): Promise<{ revokedSessions: number }> {
  const admin = await prisma.admin.findUnique({ where: { id: context.admin.id } });
  if (!admin) throw Errors.unauthenticated("账号不存在，请重新登录");

  const currentValid = await verifyPassword(admin.passwordHash, input.currentPassword);
  if (!currentValid) {
    await writeAudit({
      actorId: admin.id,
      actorName: admin.username,
      action: AUDIT_ACTIONS.PASSWORD_CHANGE_FAILED,
      targetType: "ADMIN",
      targetId: admin.id,
      result: "FAILURE",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { reason: "INVALID_CURRENT_PASSWORD" },
    });
    throw Errors.validation([{ path: "currentPassword", message: "当前密码不正确" }]);
  }

  const strength = checkPasswordStrength(input.newPassword);
  if (!strength.ok) {
    throw Errors.validation([{ path: "newPassword", message: strength.reason ?? "密码强度不足" }]);
  }

  const passwordHash = await hashPassword(input.newPassword);

  const [, revoked] = await prisma.$transaction([
    prisma.admin.update({
      where: { id: admin.id },
      data: {
        passwordHash,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
        failedLoginCount: 0,
        lockedUntil: null,
      },
    }),
    prisma.session.updateMany({
      where: { adminId: admin.id, revokedAt: null, id: { not: context.sessionId } },
      data: { revokedAt: new Date() },
    }),
  ]);

  await writeAudit({
    actorId: admin.id,
    actorName: admin.username,
    action: AUDIT_ACTIONS.PASSWORD_CHANGED,
    targetType: "ADMIN",
    targetId: admin.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
    metadata: { revokedSessions: revoked.count },
  });

  logger.info("管理员已修改密码", { adminId: admin.id, revokedSessions: revoked.count });

  return { revokedSessions: revoked.count };
}

/** 仅供其它服务复用：确认会话仍然有效（例如敏感操作二次校验） */
export async function touchSession(adminId: string, sessionId: string): Promise<void> {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: { adminId: true, revokedAt: true, expiresAt: true },
  });

  if (
    !session ||
    session.adminId !== adminId ||
    session.revokedAt ||
    session.expiresAt <= new Date()
  ) {
    throw Errors.unauthenticated("登录状态已失效，请重新登录");
  }
}

export { revokeOtherSessions };
