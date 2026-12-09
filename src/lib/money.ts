/**
 * 金额工具：数据库与服务端一律用「整数分」，只在输入/展示时转成元。
 * 不使用浮点数参与金额计算，避免 0.1 + 0.2 这类精度问题。
 */

const YUAN_PATTERN = /^(\d{1,8})(?:\.(\d{1,2}))?$/;

/** 元字符串 → 分（严格：最多两位小数，不接受负号、货币符号、千分位） */
export function parseYuanToCents(input: string): number | null {
  const value = input.trim();
  if (!value) return null;

  const matched = YUAN_PATTERN.exec(value);
  if (!matched) return null;

  const yuan = Number(matched[1]);
  const fraction = matched[2] ?? "";
  const cents = Number(fraction.padEnd(2, "0"));
  return yuan * 100 + cents;
}

/** 分 → 元字符串（用于表单回填，不带货币符号） */
export function centsToYuan(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** 分 → 展示文案，如 ¥1,299.00 */
export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const yuan = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = String(abs % 100).padStart(2, "0");
  return `${sign}¥${yuan}.${fraction}`;
}
