import { describe, expect, it } from "vitest";
import {
  daysBetween,
  daysTogether,
  formatChineseDate,
  formatMonthDay,
  parseDateOnly,
  todayInTimeZone,
} from "@/lib/love-days";

describe("parseDateOnly", () => {
  it("接受合法日期", () => {
    expect(parseDateOnly("2023-05-20")).toEqual({ year: 2023, month: 5, day: 20 });
    expect(parseDateOnly("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29 });
  });

  it("拒绝非法日期与格式", () => {
    expect(parseDateOnly("2023-02-29")).toBeNull();
    expect(parseDateOnly("2023-13-01")).toBeNull();
    expect(parseDateOnly("2023-5-20")).toBeNull();
    expect(parseDateOnly("")).toBeNull();
  });
});

describe("todayInTimeZone", () => {
  it("按东八区取日期：UTC 16:00 已是次日", () => {
    expect(todayInTimeZone(new Date("2026-12-31T16:00:00Z"))).toBe("2027-01-01");
    expect(todayInTimeZone(new Date("2026-12-31T15:59:59Z"))).toBe("2026-12-31");
  });
});

describe("daysBetween", () => {
  it("计算整天差，跨年正确", () => {
    expect(daysBetween("2023-05-20", "2023-05-20")).toBe(0);
    expect(daysBetween("2023-12-31", "2024-01-01")).toBe(1);
    expect(daysBetween("2024-01-01", "2023-12-31")).toBe(-1);
  });

  it("非法日期返回 null", () => {
    expect(daysBetween("2023-02-30", "2023-03-01")).toBeNull();
  });
});

describe("daysTogether", () => {
  const now = new Date("2026-12-10T04:00:00Z"); // 东八区 2026-12-10 12:00

  it("起始日当天算第 1 天", () => {
    expect(daysTogether("2026-12-10", now)).toBe(1);
  });

  it("跨过一天算第 2 天", () => {
    expect(daysTogether("2026-12-09", now)).toBe(2);
  });

  it("起始日在未来返回 0", () => {
    expect(daysTogether("2026-12-11", now)).toBe(0);
  });

  it("起始日非法返回 0", () => {
    expect(daysTogether("2026-02-30", now)).toBe(0);
  });
});

describe("日期格式化", () => {
  it("中文日期与紧凑日期", () => {
    expect(formatChineseDate("2023-05-20")).toBe("2023年5月20日");
    expect(formatMonthDay("2023-05-09")).toBe("05.09");
  });

  it("非法值原样返回", () => {
    expect(formatChineseDate("bad")).toBe("bad");
    expect(formatMonthDay("2023-13-01")).toBe("2023-13-01");
  });
});
