import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CINEMATIC_IMAGES,
  cinematicDemoConfig,
  collectCinematicImages,
} from "@/features/cinematic-anniversary/cinematic-config";
import {
  getAnniversarySummary,
  getNextAnniversaryDate,
  resolveFirstMeetingDate,
  sortCinematicMilestones,
  splitParagraphs,
} from "@/features/cinematic-anniversary/cinematic-utils";

describe("时光放映厅 · 配置与素材", () => {
  it("演示资料、8 个章节文案完整", () => {
    expect(cinematicDemoConfig.template).toBe("cinematic-dark");
    expect(cinematicDemoConfig.page.theme).toBe("cinematic-dark");
    expect(cinematicDemoConfig.couple.maleName).toBe("林屿");
    expect(cinematicDemoConfig.couple.femaleName).toBe("苏念");
    expect(cinematicDemoConfig.couple.relationshipStartDate).toBe("2025-12-25");
    expect(cinematicDemoConfig.page.title).toBe("我们的故事，正在放映");
    expect(cinematicDemoConfig.hero.eyebrow).toBe("OUR LOVE STORY");
    expect(cinematicDemoConfig.hero.buttonText).toBe("开始放映");
    expect(cinematicDemoConfig.meeting.title).toBe("故事，从那一天开始。");
    expect(cinematicDemoConfig.daily.chapterMark).toBe("CHAPTER 02 · LITTLE MOMENTS");
    expect(cinematicDemoConfig.dating.chapterMark).toBe("CHAPTER 03 · DATES TO REMEMBER");
    expect(cinematicDemoConfig.travel.chapterMark).toBe("CHAPTER 04 · JOURNEY TOGETHER");
    expect(cinematicDemoConfig.milestones.chapterMark).toBe("SPECIAL EDITION · OUR MILESTONES");
    expect(cinematicDemoConfig.anniversary.title).toBe("亲爱的，恋爱一周年快乐。");
    expect(cinematicDemoConfig.letter.title).toBe("电影会有片尾，但我们的故事还在继续。");
    expect(cinematicDemoConfig.letter.buttonText).toBe("打开这封信");
    expect(cinematicDemoConfig.music).toEqual({
      enabled: true,
      src: "/api/public/music/wang-hou-yu-sheng",
      style: "C",
    });
    expect(splitParagraphs(cinematicDemoConfig.anniversary.body)).toHaveLength(5);
    expect(splitParagraphs(cinematicDemoConfig.letter.body)).toHaveLength(6);
  });

  it("24 张现有素材全部映射且 public 文件真实存在", () => {
    expect(Object.keys(CINEMATIC_IMAGES)).toHaveLength(24);
    const images = collectCinematicImages(cinematicDemoConfig);
    expect(new Set(images).size).toBe(24);
    const publicDir = path.resolve(process.cwd(), "public");
    for (const image of images) {
      expect(existsSync(path.join(publicDir, image.replace(/^\//, ""))), `${image} 不存在`).toBe(
        true,
      );
    }
  });

  it("各章节图片数量与默认映射正确", () => {
    expect(cinematicDemoConfig.daily.items).toHaveLength(6);
    expect(cinematicDemoConfig.dating.items).toHaveLength(6);
    expect(cinematicDemoConfig.travel.items).toHaveLength(6);
    expect(cinematicDemoConfig.milestones.items).toHaveLength(6);
    expect(cinematicDemoConfig.hero.image).toBe(CINEMATIC_IMAGES.sunsetSeaside);
    expect(cinematicDemoConfig.meeting.image).toBe(CINEMATIC_IMAGES.firstMeet);
    expect(cinematicDemoConfig.anniversary.mainImage).toBe(CINEMATIC_IMAGES.anniversary);
    expect(cinematicDemoConfig.anniversary.secondaryImage).toBe(CINEMATIC_IMAGES.exchangeGifts);
    // 「写给你的信」章节不配置图片
    expect("image" in cinematicDemoConfig.letter).toBe(false);
    expect("ratio" in cinematicDemoConfig.letter).toBe(false);
    expect(cinematicDemoConfig.daily.items.map((item) => item.caption)).toEqual([
      "一起做饭的日子，连烟火气都变得浪漫。",
      "晚风、路灯，还有身边的你。",
      "不用去哪里，和你待在一起就很好。",
      "醒来时发现你在身边，就是很好的早晨。",
      "连普通的采购清单，也因为有你变得有趣。",
      "下雨也没关系，我们可以一起慢慢走。",
    ]);
    expect(cinematicDemoConfig.milestones.items.map((item) => item.title)).toEqual([
      "第一次相遇",
      "你的生日",
      "情人节",
      "恋爱周年",
      "交换礼物",
      "一起奔向未来",
    ]);
  });
});

describe("时光放映厅 · 日期、周年与时间轴", () => {
  it("开始日为第 1 天，2026-12-27 显示第 368 天", () => {
    expect(getAnniversarySummary("2025-12-25", "2025-12-25").days).toBe(1);
    expect(getAnniversarySummary("2025-12-25", "2025-12-26").days).toBe(2);
    const today = getAnniversarySummary("2025-12-25", "2026-12-27");
    expect(today.days).toBe(368);
    expect(today.completedYears).toBe(1);
    expect(today.isAnniversaryDay).toBe(false);
    const anniversary = getAnniversarySummary("2025-12-25", "2026-12-25");
    expect(anniversary.days).toBe(366);
    expect(anniversary.isAnniversaryDay).toBe(true);
  });

  it("下一个周年日期按年月日计算，周年当天返回当天，过后返回下一年", () => {
    expect(getNextAnniversaryDate("2025-12-25", "2026-12-24")).toBe("2026-12-25");
    expect(getNextAnniversaryDate("2025-12-25", "2026-12-25")).toBe("2026-12-25");
    expect(getNextAnniversaryDate("2025-12-25", "2026-12-26")).toBe("2027-12-25");
    expect(getNextAnniversaryDate("2025-12-25", "2026-12-27")).toBe("2027-12-25");
    expect(getNextAnniversaryDate("2024-02-29", "2025-02-27")).toBe("2025-02-28");
    expect(getNextAnniversaryDate("2024-02-29", "2025-02-28")).toBe("2025-02-28");
    expect(getNextAnniversaryDate("2024-02-29", "2025-03-01")).toBe("2026-02-28");
    expect(getNextAnniversaryDate("bad", "2026-12-27")).toBeNull();
  });

  it("开始日期晚于今天：不显示负数", () => {
    const summary = getAnniversarySummary("2026-12-25", "2026-12-24");
    expect(summary.started).toBe(false);
    expect(summary.days).toBe(0);
    expect(summary.isAnniversaryDay).toBe(false);
  });

  it("初次相遇日期为空时隐藏，不拿恋爱日期代替", () => {
    expect(resolveFirstMeetingDate({ meetingDate: "", coupleFirstMeetingDate: "" })).toBe("");
    expect(
      resolveFirstMeetingDate({ meetingDate: "", coupleFirstMeetingDate: "2024-05-20" }),
    ).toBe("2024-05-20");
    expect(
      resolveFirstMeetingDate({ meetingDate: "2024-06-01", coupleFirstMeetingDate: "2024-05-20" }),
    ).toBe("2024-06-01");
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
      { image: "f", title: "无效日期", date: "not-a-date", description: "", ratio: "landscape" as const },
    ];
    expect(sortCinematicMilestones(items).map((item) => item.title)).toEqual([
      "有日期早",
      "有日期晚",
      "无日期一",
      "无日期二",
      "无效日期",
    ]);
  });
});
