import "server-only";
import type { AuditResult, Prisma } from "@/server/db/generated/client";
import { prisma } from "@/server/db";
import type { AuditLogItem } from "@/types/api";
import { logger } from "@/server/utils/logger";
import { buildPageResult, type Pagination } from "@/server/utils/pagination";

/**
 * 操作日志写入。
 * 原则：只记录「谁、在什么时间、对什么资源、做了什么、结果如何」，
 * 绝不写入密码、令牌、密钥或完整客户隐私数据。
 * 支持传入事务客户端：关键业务（订单创建、状态流转）与日志在同一事务内提交。
 */
export const AUDIT_ACTIONS = {
  LOGIN_SUCCESS: "LOGIN_SUCCESS",
  LOGIN_FAILED: "LOGIN_FAILED",
  LOGIN_LOCKED: "LOGIN_LOCKED",
  LOGOUT: "LOGOUT",
  PASSWORD_CHANGED: "PASSWORD_CHANGED",
  PASSWORD_CHANGE_FAILED: "PASSWORD_CHANGE_FAILED",

  CUSTOMER_CREATED: "CUSTOMER_CREATED",
  CUSTOMER_UPDATED: "CUSTOMER_UPDATED",
  CUSTOMER_ARCHIVED: "CUSTOMER_ARCHIVED",
  CUSTOMER_RESTORED: "CUSTOMER_RESTORED",
  CUSTOMER_DELETED: "CUSTOMER_DELETED",

  ORDER_CREATED: "ORDER_CREATED",
  ORDER_UPDATED: "ORDER_UPDATED",
  ORDER_STATUS_CHANGED: "ORDER_STATUS_CHANGED",
  ORDER_DELETED: "ORDER_DELETED",

  ORDER_MATERIAL_LINK_CREATED: "ORDER_MATERIAL_LINK_CREATED",
  ORDER_MATERIAL_LINK_REVOKED: "ORDER_MATERIAL_LINK_REVOKED",
  ORDER_MATERIAL_SUBMITTED: "ORDER_MATERIAL_SUBMITTED",
  ORDER_MATERIAL_CONFIRMED: "ORDER_MATERIAL_CONFIRMED",
  ORDER_MATERIAL_REOPENED: "ORDER_MATERIAL_REOPENED",

  TEMPLATE_STATUS_CHANGED: "TEMPLATE_STATUS_CHANGED",

  PAGE_CREATED: "PAGE_CREATED",
  PAGE_CONFIG_UPDATED: "PAGE_CONFIG_UPDATED",
  PAGE_PUBLISHED: "PAGE_PUBLISHED",
  PAGE_UNPUBLISHED: "PAGE_UNPUBLISHED",
  PAGE_ARCHIVED: "PAGE_ARCHIVED",
  PAGE_RESTORED: "PAGE_RESTORED",

  ASSET_UPLOADED: "ASSET_UPLOADED",
  ASSET_DELETED: "ASSET_DELETED",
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

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function writeAudit(input: AuditInput, client: DbClient = prisma): Promise<void> {
  try {
    await client.auditLog.create({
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
    // 审计写失败不阻断主流程（独立连接时）；事务内调用时错误会随事务一起回滚
    logger.error("写入操作日志失败", {
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      error,
    });
  }
}

function toAuditLogItem(row: {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  actorName: string | null;
  result: AuditResult;
  metadata: unknown;
  createdAt: Date;
}): AuditLogItem {
  return {
    id: row.id,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    actorName: row.actorName,
    result: row.result,
    metadata: (row.metadata as Record<string, unknown> | null) ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listAuditLogs(
  filters: { targetType?: string; targetId?: string; action?: string },
  pagination: Pagination,
) {
  const where: Prisma.AuditLogWhereInput = {
    ...(filters.targetType ? { targetType: filters.targetType } : {}),
    ...(filters.targetId ? { targetId: filters.targetId } : {}),
    ...(filters.action ? { action: filters.action } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return buildPageResult(rows.map(toAuditLogItem), total, pagination);
}

/** 查询某个资源的操作时间线（订单详情、网页详情） */
export async function listTargetHistory(
  targetType: string,
  targetId: string,
  take = 20,
): Promise<AuditLogItem[]> {
  const rows = await prisma.auditLog.findMany({
    where: { targetType, targetId },
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.map(toAuditLogItem);
}
