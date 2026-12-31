import "server-only";
import { Errors } from "@/server/utils/errors";

type Bucket = { count: number; resetAt: number };

/**
 * 进程内滑动窗口限流。
 * 适用场景：MVP 单实例部署（登录、上传凭证等高频接口）。
 * 已知限制：多实例部署时失效，扩容前需替换为 Redis，接口保持不变。
 */
const buckets = new Map<string, Bucket>();
const MAX_KEYS = 5_000;

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };

export function consume(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): RateLimitResult {
  if (buckets.size > MAX_KEYS) sweep(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  if (bucket.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, retryAfterSeconds: 0 };
}

export function sweep(now: number = Date.now()): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/** 仅供测试与运维脚本使用 */
export function resetAll(): void {
  buckets.clear();
}

/** 超限时直接抛统一 429（带建议等待秒数），供公开接口使用 */
export function assertRateLimit(key: string, limit: number, windowMs: number): void {
  const result = consume(key, limit, windowMs);
  if (!result.allowed) {
    throw Errors.rateLimited(`操作过于频繁，请 ${result.retryAfterSeconds} 秒后再试`);
  }
}
