import { addYearsClamped, getAnniversarySummary, formatDotDate } from "@/features/anniversary/anniversary-utils";
import { parseDateOnly, type DateParts } from "@/lib/love-days";
import type { CinematicMilestone } from "./cinematic-config";

export { formatDotDate, getAnniversarySummary };

function compareDateParts(a: DateParts, b: DateParts): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

/**
 * 重要时刻排序：
 * - 关闭（enabled:false）的节点隐藏；
 * - 有日期的节点按日期升序排在前面；
 * - 无日期节点按配置顺序排在后面，不虚构日期。
 */
export function sortCinematicMilestones(items: CinematicMilestone[]): CinematicMilestone[] {
  const enabled = items.filter((item) => item.enabled !== false);
  const dated = enabled
    .map((item, order) => ({ item, order, parts: item.date ? parseDateOnly(item.date) : null }))
    .filter((entry): entry is { item: CinematicMilestone; order: number; parts: DateParts } =>
      Boolean(entry.parts),
    )
    .sort((a, b) => compareDateParts(a.parts, b.parts) || a.order - b.order);
  const undated = enabled.filter((item) => !item.date || !parseDateOnly(item.date));
  return [...dated.map((entry) => entry.item), ...undated];
}

/**
 * 下一个周年日期（YYYY-MM-DD）：按年月日计算，闰年 2 月 29 日按 clamp 规则落到 2 月 28 日。
 * - 今天早于周年：返回即将到来的周年；
 * - 今天正好是周年：返回当天；
 * - 今天已过周年：返回下一年的周年。
 */
export function getNextAnniversaryDate(startDate: string, today: string): string | null {
  const start = parseDateOnly(startDate);
  const now = parseDateOnly(today);
  if (!start || !now) return null;
  for (let years = 1; years <= 120; years += 1) {
    const candidate = addYearsClamped(startDate, years);
    if (!candidate) return null;
    const parts = parseDateOnly(candidate);
    if (!parts) return null;
    if (compareDateParts(parts, now) >= 0) return candidate;
  }
  return null;
}

/** 把情书/故事的多段文本拆成段落，忽略空行 */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** 初次相遇日期：meeting.date 优先，其次 couple.firstMeetingDate；都没有则返回空字符串（隐藏日期） */
export function resolveFirstMeetingDate(options: {
  meetingDate?: string;
  coupleFirstMeetingDate?: string;
}): string {
  const candidates = [options.meetingDate, options.coupleFirstMeetingDate];
  for (const value of candidates) {
    if (value && parseDateOnly(value)) return value;
  }
  return "";
}
