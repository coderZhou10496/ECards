import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetweenInclusive,
  formatDateOnly,
  isExpired,
  parseDateOnly,
  renewalBase,
  startOfDayInZone,
  zonedParts,
} from "@/server/utils/datetime";

describe("datetime · 时区换算", () => {
  it("UTC 晚间应算作上海次日", () => {
    const date = new Date("2026-12-09T16:30:00.000Z"); // 上海 2026-12-10 00:30
    expect(zonedParts(date)).toMatchObject({ year: 2026, month: 12, day: 10, hour: 0, minute: 30 });
    expect(formatDateOnly(date)).toBe("2026-12-10");
  });

  it("当日 0 点应换算为前一日 16:00Z", () => {
    const start = startOfDayInZone(new Date("2026-12-09T16:30:00.000Z"));
    expect(start.toISOString()).toBe("2026-12-09T16:00:00.000Z");
  });

  it("解析 YYYY-MM-DD 得到上海当日 0 点", () => {
    expect(parseDateOnly("2026-12-09").toISOString()).toBe("2026-12-08T16:00:00.000Z");
  });

  it("拒绝不存在的日期与错误格式", () => {
    expect(() => parseDateOnly("2026-02-30")).toThrow(RangeError);
    expect(() => parseDateOnly("2026-13-01")).toThrow(RangeError);
    expect(() => parseDateOnly("2026/12/09")).toThrow(RangeError);
    expect(() => parseDateOnly("2026-12-9")).toThrow(RangeError);
  });

  it("闰年 2 月 29 日可正常解析", () => {
    expect(formatDateOnly(parseDateOnly("2024-02-29"))).toBe("2024-02-29");
  });
});

describe("datetime · 恋爱天数", () => {
  it("起始日当天记为第 1 天", () => {
    const start = parseDateOnly("2026-06-01");
    expect(daysBetweenInclusive(start, new Date("2026-06-01T03:00:00.000Z"))).toBe(1);
  });

  it("跨月计算正确", () => {
    const start = parseDateOnly("2026-06-01");
    expect(daysBetweenInclusive(start, new Date("2026-07-01T03:00:00.000Z"))).toBe(31);
  });

  it("闰年跨 2 月计算正确", () => {
    const start = parseDateOnly("2024-02-28");
    expect(daysBetweenInclusive(start, new Date("2024-03-01T03:00:00.000Z"))).toBe(3);
  });

  it("跨年计算正确", () => {
    const start = parseDateOnly("2025-12-31");
    expect(daysBetweenInclusive(start, new Date("2026-01-01T03:00:00.000Z"))).toBe(2);
  });

  it("上海日界前 30 分钟仍算前一天", () => {
    const start = parseDateOnly("2026-12-01");
    // 上海 2026-12-02 23:30
    expect(daysBetweenInclusive(start, new Date("2026-12-02T15:30:00.000Z"))).toBe(2);
    // 上海 2026-12-03 00:30
    expect(daysBetweenInclusive(start, new Date("2026-12-02T16:30:00.000Z"))).toBe(3);
  });
});

describe("datetime · 有效期", () => {
  const now = new Date("2026-12-09T02:00:00.000Z");

  it("到期判定为左闭右开（到达即过期）", () => {
    expect(isExpired(new Date("2026-12-09T02:00:00.000Z"), now)).toBe(true);
    expect(isExpired(new Date("2026-12-09T02:00:01.000Z"), now)).toBe(false);
  });

  it("未到期从原到期时间顺延，已到期从当前时间起算", () => {
    const future = addDays(now, 10);
    expect(renewalBase(future, now).toISOString()).toBe(future.toISOString());

    const past = addDays(now, -10);
    expect(renewalBase(past, now).toISOString()).toBe(now.toISOString());
  });

  it("addDays 不改变时分秒", () => {
    expect(addDays(new Date("2026-01-01T00:00:00.000Z"), 30).toISOString()).toBe(
      "2026-01-31T00:00:00.000Z",
    );
  });
});
