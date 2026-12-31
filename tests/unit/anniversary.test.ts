import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ANNIVERSARY_IMAGES,
  anniversaryDemoConfig,
  collectAnniversaryImages,
} from "@/features/anniversary/anniversary-config";
import {
  addYearsClamped,
  completedYears,
  formatChineseNumber,
  formatDotDate,
  getAnniversarySummary,
  sortAnniversaryDates,
} from "@/features/anniversary/anniversary-utils";

describe("恋爱纪念册 · 日期与周年", () => {
  it("开始日当天计为第 1 天，演示日期一周年为第 366 天", () => {
    expect(getAnniversarySummary("2025-12-25", "2025-12-25").days).toBe(1);
    expect(getAnniversarySummary("2025-12-25", "2025-12-26").days).toBe(2);
    const summary = getAnniversarySummary("2025-12-25", "2026-12-25");
    expect(summary.days).toBe(366);
    expect(summary.completedYears).toBe(1);
    expect(summary.anniversaryDate).toBe("2026-12-25");
    expect(summary.anniversaryLabel).toBe("一周年纪念日");
    expect(summary.isAnniversaryDay).toBe(true);
  });

  it("按年月日判断周年，不用 365 天倍数判断", () => {
    expect(completedYears("2025-12-25", "2026-12-24")).toBe(0);
    expect(completedYears("2025-12-25", "2026-12-25")).toBe(1);
    expect(completedYears("2024-02-29", "2025-02-27")).toBe(0);
    expect(completedYears("2024-02-29", "2025-02-28")).toBe(1);
    expect(completedYears("2024-02-29", "2028-02-29")).toBe(4);
    expect(completedYears("2024-01-31", "2025-02-28")).toBe(1);
  });

  it("闰年与跨年日期加年处理", () => {
    expect(addYearsClamped("2024-02-29", 1)).toBe("2025-02-28");
    expect(addYearsClamped("2024-02-29", 4)).toBe("2028-02-29");
    expect(addYearsClamped("2025-12-25", 1)).toBe("2026-12-25");
    expect(addYearsClamped("bad", 1)).toBeNull();
  });

  it("开始日期晚于今天：不显示负数，给未开始状态", () => {
    const summary = getAnniversarySummary("2026-12-25", "2026-12-24");
    expect(summary.started).toBe(false);
    expect(summary.days).toBe(0);
    expect(summary.isAnniversaryDay).toBe(false);
  });

  it("按所选纪念日目标展示：二周年 / 自定义第 N 天，未传默认一周年", () => {
    const second = getAnniversarySummary("2025-01-13", "2026-12-28", {
      unit: "YEARS",
      value: 2,
    });
    expect(second.anniversaryDate).toBe("2027-01-13");
    expect(second.anniversaryLabel).toBe("二周年纪念日");
    expect(second.isAnniversaryDay).toBe(false);

    const secondDay = getAnniversarySummary("2025-01-13", "2027-01-13", {
      unit: "YEARS",
      value: 2,
    });
    expect(secondDay.isAnniversaryDay).toBe(true);

    const day520 = getAnniversarySummary("2025-01-13", "2026-12-28", {
      unit: "DAYS",
      value: 520,
    });
    expect(day520.anniversaryDate).toBe("2026-06-16");
    expect(day520.anniversaryLabel).toBe("520 天纪念日");

    const fallback = getAnniversarySummary("2025-01-13", "2026-12-28");
    expect(fallback.anniversaryDate).toBe("2026-01-13");
    expect(fallback.anniversaryLabel).toBe("一周年纪念日");
  });

  it("日期格式与中文数字", () => {
    expect(formatDotDate("2025-12-25")).toBe("2025.12.25");
    expect(formatChineseNumber(1)).toBe("一");
    expect(formatChineseNumber(10)).toBe("十");
    expect(formatChineseNumber(11)).toBe("十一");
    expect(formatChineseNumber(21)).toBe("二十一");
  });
});

describe("恋爱纪念册 · 配置与素材", () => {
  it("8 个章节文案完整，24 张图片映射全部存在", () => {
    expect(anniversaryDemoConfig.page.title).toBe("写给我们的每一天");
    expect(anniversaryDemoConfig.couple.maleName).toBe("林屿");
    expect(anniversaryDemoConfig.couple.femaleName).toBe("苏念");
    expect(anniversaryDemoConfig.couple.relationshipStartDate).toBe("2025-12-25");
    expect(anniversaryDemoConfig.daily.items).toHaveLength(6);
    expect(anniversaryDemoConfig.dating.items).toHaveLength(6);
    expect(anniversaryDemoConfig.travel.items).toHaveLength(6);
    expect(anniversaryDemoConfig.dates.items).toHaveLength(6);
    // 「写给你的信」章节不配置图片
    expect("image" in anniversaryDemoConfig.letter).toBe(false);
    expect("ratio" in anniversaryDemoConfig.letter).toBe(false);
    expect(Object.keys(ANNIVERSARY_IMAGES)).toHaveLength(24);

    const images = collectAnniversaryImages(anniversaryDemoConfig);
    expect(images).toHaveLength(24);
    const publicDir = path.resolve(process.cwd(), "public");
    for (const image of images) {
      expect(existsSync(path.join(publicDir, image.replace(/^\//, ""))), `${image} 不存在`).toBe(
        true,
      );
    }
  });

  it("重要时刻：有日期按日期升序，无日期按配置顺序在后，关闭项不显示", () => {
    const items = [
      { image: "a", title: "无日期一", description: "", ratio: "portrait" as const },
      {
        image: "b",
        title: "有日期晚",
        date: "2025-05-01",
        description: "",
        ratio: "landscape" as const,
      },
      { image: "c", title: "关闭", description: "", ratio: "portrait" as const, enabled: false },
      {
        image: "d",
        title: "有日期早",
        date: "2024-01-01",
        description: "",
        ratio: "portrait" as const,
      },
      { image: "e", title: "无日期二", description: "", ratio: "landscape" as const },
    ];
    expect(sortAnniversaryDates(items).map((item) => item.title)).toEqual([
      "有日期早",
      "有日期晚",
      "无日期一",
      "无日期二",
    ]);
  });
});
