import "server-only";
import type { AuditResult } from "@/server/db/generated/enums";
import { prisma } from "@/server/db";
import { logger } from "@/server/utils/logger";

/**
 * 操作日志写入。
 * 原则：只记录「谁、在什么时间、对什么资源、做了什么、结果如何」，
 * 绝不写入密码、令牌、密钥或完整客户隐私数据。
 * 日志写失败不阻断主流程（但会记录服务端错误），因此关键业务仍需在同一事务内落库的场景另行处理。
 */
export const AUDIT_ACTIONS = {
  LOGIN_SUCCESS: "LOGIN_SUCCESS",
  LOGIN_FAILED: "LOGIN_FAILED",
  LOGIN_LOCKED: "LOGIN_LOCKED",
  LOGOUT: "LOGOUT",
  PASSWORD_CHANGED: "PASSWORD_CHANGED",
  PASSWORD_CHANGE_FAILED: "PASSWORD_CHANGE_FAILED",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export type AuditInput = {
  actorId?: string | null;
  actorName?: string | null;
  action: AuditAction | string;
  targetType: string;
  targetId?: string | null;
  result?: AuditResult;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
};

export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorName: input.actorName ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        result: input.result ?? "SUCCESS",
        ip: input.ip?.slice(0, 45) ?? null,
        userAgent: input.userAgent?.slice(0, 255) ?? null,
        metadata: input.metadata ?? undefined,
      },
    });
  } catch (error) {
    logger.error("写入操作日志失败", {
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      error,
    });
  }
}
