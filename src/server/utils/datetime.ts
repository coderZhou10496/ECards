/**
 * 日期与计时工具。
 * 规则：数据库存 timestamptz；业务日界统一按 APP_TIMEZONE（默认 Asia/Shanghai）计算；
 *      前端计时器只做展示，有效期与天数判定一律以服务端时间为准。
 */
export const DEFAULT_TIME_ZONE = "Asia/Shanghai";

/** 中国自 1991 年起不使用夏令时，但这里仍通过 Intl 取时区偏移，避免硬编码 +08:00 */
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  formatterCache.set(timeZone, formatter);
  return formatter;
}

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

/** 取得某一时刻在目标时区的「墙上时间」各字段 */
export function zonedParts(date: Date, timeZone: string = DEFAULT_TIME_ZONE): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((part) => part.type === type);
    return found ? Number(found.value) : 0;
  };

  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour"),
    minute: pick("minute"),
    second: pick("second"),
  };
}

/** 目标时区相对 UTC 的偏移（毫秒，东八区为 +28800000） */
function zoneOffsetMs(date: Date, timeZone: string): number {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - truncated;
}

/** 把「目标时区的墙上时间」转换为绝对时刻 */
export function wallTimeToDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  timeZone: string = DEFAULT_TIME_ZONE,
): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const offset = zoneOffsetMs(guess, timeZone);
  return new Date(guess.getTime() - offset);
}

/** 当日 00:00:00（目标时区）对应的绝对时刻 */
export function startOfDayInZone(date: Date, timeZone: string = DEFAULT_TIME_ZONE): Date {
  const p = zonedParts(date, timeZone);
  return wallTimeToDate(p.year, p.month, p.day, 0, 0, 0, timeZone);
}

/** `YYYY-MM-DD`，按目标时区 */
export function formatDateOnly(date: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const p = zonedParts(date, timeZone);
  const month = String(p.month).padStart(2, "0");
  const day = String(p.day).padStart(2, "0");
  return `${p.year}-${month}-${day}`;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 严格解析 `YYYY-MM-DD`（拒绝 2026-02-30 这类不存在的日期），返回目标时区当日 0 点 */
export function parseDateOnly(value: string, timeZone: string = DEFAULT_TIME_ZONE): Date {
  const matched = DATE_ONLY_PATTERN.exec(value);
  if (!matched) {
    throw new RangeError(`日期格式必须为 YYYY-MM-DD，收到：${value}`);
  }

  const year = Number(matched[1]);
  const month = Number(matched[2]);
  const day = Number(matched[3]);

  const date = wallTimeToDate(year, month, day, 0, 0, 0, timeZone);
  const roundTrip = zonedParts(date, timeZone);
  if (roundTrip.year !== year || roundTrip.month !== month || roundTrip.day !== day) {
    throw new RangeError(`日期不存在：${value}`);
  }
  return date;
}

/** 目标时区下的「天序号」，用于跨月、跨年、闰年的天数计算 */
export function dayIndex(date: Date, timeZone: string = DEFAULT_TIME_ZONE): number {
  const p = zonedParts(date, timeZone);
  return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86_400_000);
}

/** 恋爱天数：起始日当天记为第 1 天 */
export function daysBetweenInclusive(
  start: Date,
  end: Date = new Date(),
  timeZone: string = DEFAULT_TIME_ZONE,
): number {
  return dayIndex(end, timeZone) - dayIndex(start, timeZone) + 1;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/** 有效期是否已过（服务端唯一判定入口） */
export function isExpired(expireAt: Date, now: Date = new Date()): boolean {
  return now.getTime() >= expireAt.getTime();
}

/** 续费起算点：已到期从当前时间算，未到期从原到期时间顺延 */
export function renewalBase(expireAt: Date, now: Date = new Date()): Date {
  return expireAt.getTime() > now.getTime() ? expireAt : now;
}
