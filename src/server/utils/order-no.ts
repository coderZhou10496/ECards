import { randomBytes } from "node:crypto";
import { formatDateOnly } from "@/server/utils/datetime";

/**
 * 订单号：SY + yyyyMMdd（商家业务时区）+ 6 位随机 base32。
 * 不使用自增序号，避免暴露订单量与顺序；唯一性由数据库唯一约束 + 冲突重试保证。
 */
const ORDER_NO_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 去掉 0/1/I/O，便于口头与手写核对
const RANDOM_LENGTH = 6;
const LIMIT = 256 - (256 % ORDER_NO_ALPHABET.length);

function randomSegment(length: number): string {
  let result = "";
  while (result.length < length) {
    for (const byte of randomBytes(length + 4)) {
      if (byte >= LIMIT) continue;
      result += ORDER_NO_ALPHABET[byte % ORDER_NO_ALPHABET.length];
      if (result.length === length) break;
    }
  }
  return result;
}

export function generateOrderNo(date: Date = new Date()): string {
  const ymd = formatDateOnly(date).replace(/-/g, "");
  return `SY${ymd}${randomSegment(RANDOM_LENGTH)}`;
}

export const ORDER_NO_PATTERN = /^SY\d{8}[2-9A-HJ-NP-Z]{6}$/;

export function isOrderNo(value: string): boolean {
  return ORDER_NO_PATTERN.test(value);
}
