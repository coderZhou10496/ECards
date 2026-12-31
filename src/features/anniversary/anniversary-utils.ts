import { daysBetween, parseDateOnly, type DateParts } from "@/lib/love-days";
import {
  anniversaryTargetDate,
  anniversaryTargetLabel,
  formatChineseNumber,
  normalizeAnniversaryTarget,
  type AnniversaryTarget,
} from "@/lib/anniversary-target";

export { formatChineseNumber };
import type { AnniversaryDateItem } from "./anniversary-config";

/** YYYY-MM-DD → YYYY.MM.DD（页面展示格式） */
export function formatDotDate(value: string): string {
  const parts = parseDateOnly(value);
  if (!parts) return value;
  return `${parts.year}.${String(parts.month).padStart(2, "0")}.${String(parts.day).padStart(2, "0")}`;
}

/** 按年月日给日期加 N 年；2 月 29 日在非闰年落到 2 月 28 日 */
export function addYearsClamped(value: string, years: number): string | null {
  const parts = parseDateOnly(value);
  if (!parts) return null;
  const targetYear = parts.year + years;
  const lastDayOfMonth = new Date(Date.UTC(targetYear, parts.month, 0)).getUTCDate();
  const day = Math.min(parts.day, lastDayOfMonth);
  return `${targetYear}-${String(parts.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function compareDateParts(a: DateParts, b: DateParts): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

/** 已满几个完整周年（按年月日判断，不看是否为 365 的倍数） */
export function completedYears(startDate: string, today: string): number {
  const start = parseDateOnly(startDate);
  const now = parseDateOnly(today);
  if (!start || !now) return 0;
  if (compareDateParts(now, start) < 0) return 0;

  let years = now.year - start.year;
  const anniversary = addYearsClamped(startDate, years);
  const anniversaryParts = anniversary ? parseDateOnly(anniversary) : null;
  if (anniversaryParts && compareDateParts(now, anniversaryParts) < 0) {
    years -= 1;
  }
  return Math.max(0, years);
}

export type AnniversarySummary = {
  /** 相爱天数；开始日为第 1 天，未开始为 0 */
  days: number;
  started: boolean;
  completedYears: number;
  /** 用于展示的周年年数（未满一年时为 1，指向即将到来的一周年） */
  displayYears: number;
  /** 周年纪念日 YYYY-MM-DD */
  anniversaryDate: string;
  anniversaryLabel: string;
  /** 今天是否正好是周年纪念日（满一年及以上） */
  isAnniversaryDay: boolean;
};

export function getAnniversarySummary(
  startDate: string,
  today: string,
  target?: Partial<AnniversaryTarget> | null,
): AnniversarySummary {
  const start = parseDateOnly(startDate);
  const todayParts = parseDateOnly(today);
  const diff = daysBetween(startDate, today);
  const normalizedTarget = normalizeAnniversaryTarget(target);
  const targetDate = anniversaryTargetDate(startDate, normalizedTarget) ?? "";
  const targetParts = targetDate ? parseDateOnly(targetDate) : null;
  const label = anniversaryTargetLabel(normalizedTarget);
  const displayYears = normalizedTarget.unit === "YEARS" ? normalizedTarget.value : 1;

  if (!start || !todayParts || diff === null || diff < 0) {
    return {
      days: 0,
      started: false,
      completedYears: 0,
      displayYears,
      anniversaryDate: targetDate,
      anniversaryLabel: label,
      isAnniversaryDay: false,
    };
  }

  const years = completedYears(startDate, today);
  const isAnniversaryDay = Boolean(
    targetParts && compareDateParts(todayParts, targetParts) === 0,
  );

  return {
    days: diff + 1,
    started: true,
    completedYears: years,
    displayYears,
    anniversaryDate: targetDate,
    anniversaryLabel: label,
    isAnniversaryDay,
  };
}

/** 重要时刻排序：有日期的按日期升序在前，无日期的按原配置顺序在后；过滤关闭项 */
export function sortAnniversaryDates(items: AnniversaryDateItem[]): AnniversaryDateItem[] {
  const enabled = items.filter((item) => item.enabled !== false);
  const dated = enabled
    .map((item, order) => ({ item, order, parts: item.date ? parseDateOnly(item.date) : null }))
    .filter((entry): entry is { item: AnniversaryDateItem; order: number; parts: DateParts } =>
      Boolean(entry.parts),
    )
    .sort((a, b) => compareDateParts(a.parts, b.parts) || a.order - b.order);
  const undated = enabled.filter((item) => !item.date || !parseDateOnly(item.date));
  return [...dated.map((entry) => entry.item), ...undated];
}
