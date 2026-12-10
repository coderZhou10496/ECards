/**
 * 客户展示端的日期与天数计算（纯函数，无 IO，方便单测）。
 * 统一按东八区计算「今天」：服务器可能跑在 UTC，不能直接用 new Date().getDate()。
 */

export const DISPLAY_TIME_ZONE = "Asia/Shanghai";

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export type DateParts = { year: number; month: number; day: number };

/** 解析 YYYY-MM-DD；非法日期（含 2 月 30 日、闰年 2 月 29 日以外的日期）返回 null */
export function parseDateOnly(value: string): DateParts | null {
  const match = DATE_ONLY_PATTERN.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));

  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/** 指定时区的「今天」，返回 YYYY-MM-DD */
export function todayInTimeZone(
  now: Date = new Date(),
  timeZone: string = DISPLAY_TIME_ZONE,
): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** 两个 YYYY-MM-DD 之间的整天差（end - start）；任一非法返回 null */
export function daysBetween(startDate: string, endDate: string): number | null {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (!start || !end) return null;

  const startUtc = Date.UTC(start.year, start.month - 1, start.day);
  const endUtc = Date.UTC(end.year, end.month - 1, end.day);
  return Math.round((endUtc - startUtc) / MS_PER_DAY);
}

/**
 * 「在一起第几天」：起始日算第 1 天。
 * 起始日在未来（尚未开始）返回 0，由展示端显示「从今天开始」。
 */
export function daysTogether(
  startDate: string,
  now: Date = new Date(),
  timeZone: string = DISPLAY_TIME_ZONE,
): number {
  const diff = daysBetween(startDate, todayInTimeZone(now, timeZone));
  if (diff === null || diff < 0) return 0;
  return diff + 1;
}

/** 2023-05-20 → 2023年5月20日 */
export function formatChineseDate(value: string): string {
  const parts = parseDateOnly(value);
  if (!parts) return value;
  return `${parts.year}年${parts.month}月${parts.day}日`;
}

/** 2023-05-20 → 05.20（时间轴等紧凑场景） */
export function formatMonthDay(value: string): string {
  const parts = parseDateOnly(value);
  if (!parts) return value;
  return `${String(parts.month).padStart(2, "0")}.${String(parts.day).padStart(2, "0")}`;
}
