import { randomBytes } from "node:crypto";

/**
 * 客户访问 slug 生成。
 * 22 位 base62 ≈ 130 bit 熵，不可从客户 ID 推导，也不与自增序号相关。
 */
export const SLUG_LENGTH = 22;

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const SLUG_PATTERN = new RegExp(`^[0-9A-Za-z]{${SLUG_LENGTH}}$`);

export function generateSlug(length: number = SLUG_LENGTH): string {
  if (length <= 0) throw new RangeError("slug 长度必须大于 0");

  // 拒绝采样，避免 256 % 62 取模带来的分布偏斜
  const limit = 256 - (256 % ALPHABET.length);
  let result = "";

  while (result.length < length) {
    const bytes = randomBytes(Math.max(16, length));
    for (const byte of bytes) {
      if (byte >= limit) continue;
      result += ALPHABET[byte % ALPHABET.length];
      if (result.length === length) break;
    }
  }
  return result;
}

/** 校验 slug 形态：合法形态才去查库，减少无意义的数据库探测 */
export function isSlug(value: string): boolean {
  return SLUG_PATTERN.test(value);
}
