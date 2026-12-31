import { parseDateOnly } from "@/lib/love-days";

/** 恋爱纪念日目标类型：按周年 or 自定义在一起第几天 */
export const ANNIVERSARY_UNITS = ["YEARS", "DAYS"] as const;
export type AnniversaryUnit = (typeof ANNIVERSARY_UNITS)[number];

export type AnniversaryTarget = {
  unit: AnniversaryUnit;
  value: number;
};

export const DEFAULT_ANNIVERSARY_TARGET: AnniversaryTarget = { unit: "YEARS", value: 1 };
export const ANNIVERSARY_MAX_YEARS = 100;
export const ANNIVERSARY_MAX_DAYS = 36500;

/** 新建订单/配置编辑器里的周年快捷选项 */
export const ANNIVERSARY_YEAR_PRESETS = [1, 2, 3, 4, 5, 10] as const;

export function isAnniversaryUnit(value: unknown): value is AnniversaryUnit {
  return value === "YEARS" || value === "DAYS";
}

export function isValidAnniversaryTarget(unit: unknown, value: unknown): boolean {
  if (!isAnniversaryUnit(unit) || typeof value !== "number" || !Number.isInteger(value)) return false;
  if (value < 1) return false;
  return unit === "YEARS" ? value <= ANNIVERSARY_MAX_YEARS : value <= ANNIVERSARY_MAX_DAYS;
}

/** 容错归一化：缺失或非法时回退到默认「一周年」 */
export function normalizeAnniversaryTarget(
  input?: { unit?: unknown; value?: unknown } | null,
): AnniversaryTarget {
  if (input && isValidAnniversaryTarget(input.unit, input.value)) {
    return { unit: input.unit as AnniversaryUnit, value: input.value as number };
  }
  return { ...DEFAULT_ANNIVERSARY_TARGET };
}

/** 从订单字段得到恋爱纪念日目标；非恋爱纪念日订单返回 null，未选择默认一周年 */
export function anniversaryTargetForOrder(
  formKey: string | null | undefined,
  unit?: string | null,
  value?: number | null,
): AnniversaryTarget | null {
  if (formKey !== "LOVE") return null;
  return normalizeAnniversaryTarget({ unit, value });
}

export function formatChineseNumber(value: number): string {
  if (!Number.isFinite(value) || value < 1) return "";
  if (value > 99) return String(value);
  const digits = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  if (value < 10) return digits[value] ?? "";
  if (value === 10) return "十";
  if (value < 20) return `十${digits[value - 10] ?? ""}`;
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${digits[tens] ?? ""}十${digits[ones] ?? ""}`;
}

/** 按年月日加 N 年；2 月 29 日在非闰年落到 2 月 28 日 */
function addYears(startDate: string, years: number): string | null {
  const parts = parseDateOnly(startDate);
  if (!parts) return null;
  const targetYear = parts.year + years;
  const lastDayOfMonth = new Date(Date.UTC(targetYear, parts.month, 0)).getUTCDate();
  const day = Math.min(parts.day, lastDayOfMonth);
  return `${targetYear}-${String(parts.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** 按自然日偏移；用于自定义「在一起第 N 天」，开始当天算第 1 天 */
function addCalendarDays(startDate: string, offsetDays: number): string | null {
  const parts = parseDateOnly(startDate);
  if (!parts) return null;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + offsetDays));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate(),
  ).padStart(2, "0")}`;
}

/** 找到纪念日目标对应的展示日期 */
export function anniversaryTargetDate(
  startDate: string,
  target?: { unit?: unknown; value?: unknown } | null,
): string | null {
  const normalized = normalizeAnniversaryTarget(target);
  if (normalized.unit === "YEARS") return addYears(startDate, normalized.value);
  return addCalendarDays(startDate, normalized.value - 1);
}

/** 展示用标签：一周年纪念日 / 520 天纪念日 */
export function anniversaryTargetLabel(target?: { unit?: unknown; value?: unknown } | null): string {
  const normalized = normalizeAnniversaryTarget(target);
  if (normalized.unit === "YEARS") {
    return `${formatChineseNumber(normalized.value)}周年纪念日`;
  }
  return `${normalized.value} 天纪念日`;
}
