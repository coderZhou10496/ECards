import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/server/db";
import { Errors } from "@/server/utils/errors";

/**
 * 幂等保护（创建订单等易重复提交的写接口）。
 * 规则：同一 scope + key 只执行一次，重复请求返回首次结果；
 *      同 key 但请求体不同 → 409，提示客户端换了内容却复用旧键。
 */

export const IDEMPOTENCY_HEADER = "idempotency-key";
const KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const TTL_MS = 24 * 60 * 60 * 1000;

export function readIdempotencyKey(request: Request): string | null {
  const raw = request.headers.get(IDEMPOTENCY_HEADER)?.trim();
  if (!raw) return null;
  if (!KEY_PATTERN.test(raw)) {
    throw Errors.validation([
      { path: "Idempotency-Key", message: "幂等键需为 8–64 位字母、数字、下划线或短横线" },
    ]);
  }
  return raw;
}

/** 递归按键名排序后序列化，保证同一内容得到同一摘要 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;

  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`).join(",")}}`;
}

export function hashPayload(payload: unknown): string {
  return createHash("sha256").update(stableStringify(payload)).digest("hex");
}

type RunResult<T> = { data: T; resourceId?: string };

/**
 * 执行带幂等的写操作。
 * 没有传幂等键时直接执行（调用方仍在数据库层用唯一约束兜底）。
 */
export async function withIdempotency<T>(
  params: { scope: string; key: string | null; adminId: string; payload: unknown },
  run: () => Promise<RunResult<T>>,
): Promise<{ data: T; replayed: boolean }> {
  if (!params.key) {
    const result = await run();
    return { data: result.data, replayed: false };
  }

  const requestHash = hashPayload(params.payload);
  const now = new Date();
  const existing = await prisma.idempotencyKey.findUnique({
    where: { scope_key: { scope: params.scope, key: params.key } },
  });

  if (existing) {
    const replay = await resolveExisting(existing, requestHash, now);
    if (replay) return { data: replay as T, replayed: true };
  }

  let recordId: string;
  try {
    const record = await prisma.idempotencyKey.create({
      data: {
        scope: params.scope,
        key: params.key,
        adminId: params.adminId,
        requestHash,
        expiresAt: new Date(now.getTime() + TTL_MS),
      },
      select: { id: true },
    });
    recordId = record.id;
  } catch (error) {
    // 并发请求抢先写入：回读对方结果
    if ((error as { code?: string }).code === "P2002") {
      const concurrent = await prisma.idempotencyKey.findUnique({
        where: { scope_key: { scope: params.scope, key: params.key } },
      });
      const replay = concurrent ? await resolveExisting(concurrent, requestHash, now) : null;
      if (replay) return { data: replay as T, replayed: true };
      throw Errors.conflict("上一次提交仍在处理中，请稍后重试");
    }
    throw error;
  }

  try {
    const result = await run();
    await prisma.idempotencyKey.update({
      where: { id: recordId },
      data: {
        responseJson: result.data as never,
        resourceId: result.resourceId ?? null,
      },
    });
    return { data: result.data, replayed: false };
  } catch (error) {
    // 业务失败时释放幂等键，允许客户端修正后重试
    await prisma.idempotencyKey.delete({ where: { id: recordId } }).catch(() => undefined);
    throw error;
  }
}

async function resolveExisting(
  existing: { id: string; requestHash: string; responseJson: unknown; expiresAt: Date },
  requestHash: string,
  now: Date,
): Promise<unknown | null> {
  if (existing.expiresAt.getTime() <= now.getTime()) {
    await prisma.idempotencyKey.delete({ where: { id: existing.id } }).catch(() => undefined);
    return null;
  }

  if (existing.requestHash !== requestHash) {
    throw Errors.idempotencyConflict("重复提交的请求内容与首次不一致，请刷新后重试");
  }

  if (existing.responseJson) return existing.responseJson;
  throw Errors.conflict("上一次提交仍在处理中，请稍后重试");
}

/** 生成一个随机幂等键（服务端内部使用，例如批量导入） */
export function createIdempotencyKey(): string {
  return randomBytes(18).toString("base64url");
}
