import { hash, verify } from "@node-rs/argon2";

/**
 * 密码哈希：Argon2id。
 * 参数取 OWASP 建议档位：19 MiB 内存 / 2 轮 / 并行度 1，单次约 50~100ms。
 */
const ARGON_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export async function hashPassword(plain: string): Promise<string> {
  assertPasswordLength(plain);
  return hash(plain, ARGON_OPTIONS);
}

/** 校验失败（哈希损坏、算法不支持）一律返回 false，不抛出，避免泄露内部信息 */
export async function verifyPassword(passwordHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(passwordHash, plain);
  } catch {
    return false;
  }
}

export function assertPasswordLength(plain: string): void {
  if (plain.length < PASSWORD_MIN_LENGTH) {
    throw new RangeError(`密码至少 ${PASSWORD_MIN_LENGTH} 位`);
  }
  if (plain.length > PASSWORD_MAX_LENGTH) {
    throw new RangeError(`密码不得超过 ${PASSWORD_MAX_LENGTH} 位`);
  }
}

/** 密码强度校验：长度 + 至少三类字符中的两类 */
export function checkPasswordStrength(plain: string): { ok: boolean; reason?: string } {
  if (plain.length < PASSWORD_MIN_LENGTH) {
    return { ok: false, reason: `密码至少 ${PASSWORD_MIN_LENGTH} 位` };
  }
  if (plain.length > PASSWORD_MAX_LENGTH) {
    return { ok: false, reason: `密码不得超过 ${PASSWORD_MAX_LENGTH} 位` };
  }

  const categories = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(plain),
  ).length;

  if (categories < 2) {
    return { ok: false, reason: "密码需包含字母、数字、符号中的至少两类" };
  }
  return { ok: true };
}
