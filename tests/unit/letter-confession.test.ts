import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  LETTER_CONFESSION_IMAGES,
  collectLetterImages,
  letterConfessionDemoConfig,
  type LetterConfessionConfig,
} from "@/features/letter-confession/letter-config";
import {
  formatChineseDate,
  formatLetterDate,
  parseEmphasis,
  resolveLetterCopy,
  resolvePeopleNames,
  resolveTokens,
  splitParagraphs,
  todayLocalDate,
} from "@/features/letter-confession/letter-utils";
import { getWebTemplateGroups, WEB_TEMPLATE_OPTIONS } from "@/lib/web-templates";

describe("一封写给你的信 · 配置与素材", () => {
  it("演示资料、8 个模块文案完整且未默认成功", () => {
    const { copy } = letterConfessionDemoConfig;
    expect(letterConfessionDemoConfig.template).toBe("letter-paper");
    expect(letterConfessionDemoConfig.people).toEqual({ senderName: "林屿", recipientName: "苏念" });
    expect(copy.hero.title).toBe("有一封信，想亲手交给你。");
    expect(copy.hero.button).toBe("拆开这封信");
    expect(copy.opening.title).toBe("故事的开始，是一次普通的相遇。");
    expect(copy.moments.title).toBe("后来，我开始期待每一次见面。");
    expect(copy.moments.items).toHaveLength(6);
    expect(copy.moments.items?.[3]?.paragraphs.join("\n")).toContain("慢慢地，我开始记住你的很多小习惯。");
    expect(copy.moments.items?.[4]?.paragraphs.join("\n")).toContain("下一次见面会是什么样子。");
    expect(copy.moments.items?.[5]?.paragraphs.join("\n")).toContain("真正的心动，不一定轰轰烈烈。");
    expect(copy.feelings.title).toBe("有句话，我在心里想了很久。");
    expect(copy.letter.title).toBe("有些话，还是想认真写给你。");
    expect(copy.letter.content).toContain("**我喜欢你。**");
    expect(copy.preparation.title).toBe("为了今天，我准备了很久。");
    expect(copy.confession.title).toBe("写到这里，还有一句话想亲口告诉你。");
    expect(copy.confession.question).toContain("{recipient}");
    expect(copy.confession.acceptButton).toBe("我愿意");
    expect(copy.confession.thinkButton).toBe("让我想想");
    expect(copy.ending.accepted.title).toBe("谢谢你，愿意给我们一个开始。");
    expect(copy.ending.thinking.title).toBe("谢谢你，愿意认真读完这封信。");
    // 可选的相识与写信日期默认留空，不虚构日期
    expect(copy.opening.date).toBe("");
    expect(copy.feelings.date).toBe("");
    expect(copy.letter.date).toBe("");
    // 模板示例默认使用「就是爱你 - 陶喆」，但打开页面时不自动播放
    expect(letterConfessionDemoConfig.options.showMusic).toBe(true);
    expect(letterConfessionDemoConfig.options.musicUrl).toBe(
      "/api/public/music/jiu-shi-ai-ni",
    );
  });

  it("12 张现有表白素材全部映射且 public 文件真实存在", () => {
    expect(Object.keys(LETTER_CONFESSION_IMAGES)).toHaveLength(12);
    const images = collectLetterImages(letterConfessionDemoConfig);
    expect(images).toHaveLength(12);
    expect(new Set(images.map((image) => image.src)).size).toBe(12);
    const publicDir = path.resolve(process.cwd(), "public");
    for (const image of images) {
      expect(existsSync(path.join(publicDir, image.src.replace(/^\//, ""))), `${image.src} 不存在`).toBe(
        true,
      );
      expect(image.alt.length).toBeGreaterThan(4);
    }
  });

  it("文案占位符全部替换，空姓名回退为演示姓名", () => {
    const copy = resolveLetterCopy(letterConfessionDemoConfig);
    const serialized = JSON.stringify(copy);
    expect(serialized).not.toContain("{sender}");
    expect(serialized).not.toContain("{recipient}");
    expect(copy.hero.subtitle).toBe("苏念，这里面有一些我想了很久的话。");
    expect(copy.hero.recipientLabel).toBe("致：苏念");
    expect(copy.hero.senderLabel).toBe("来自：林屿");
    expect(copy.confession.question).toBe("苏念，你愿意给我一个机会吗？");
    expect(copy.ending.accepted.signature).toBe("林屿 & 苏念");
    expect(copy.ending.thinking.signature).toBe("林屿");

    const custom = structuredClone(letterConfessionDemoConfig);
    custom.people = { senderName: "  ", recipientName: "" };
    const fallback = resolveLetterCopy(custom);
    expect(fallback.hero.recipientLabel).toBe("致：苏念");
    expect(fallback.hero.senderLabel).toBe("来自：林屿");
    expect(resolvePeopleNames({ senderName: " ", recipientName: "小满" })).toEqual({
      senderName: "林屿",
      recipientName: "小满",
    });
  });

  it("客户填写真实故事时替换默认段落，留空时保留默认文案", () => {
    const custom: LetterConfessionConfig = structuredClone(letterConfessionDemoConfig);
    custom.copy.opening.story = "那天在图书馆门口，你帮我捡起了书。\n\n后来我们成了朋友。";
    custom.copy.preparation.story = "我提前一周准备了花和灯串。";
    const copy = resolveLetterCopy(custom);
    expect(copy.opening.paragraphs).toEqual(["那天在图书馆门口，你帮我捡起了书。", "后来我们成了朋友。"]);
    expect(copy.preparation.intro).toBe("我提前一周准备了花和灯串。");

    const blank = structuredClone(letterConfessionDemoConfig);
    blank.copy.opening.story = "   ";
    blank.copy.preparation.story = "";
    const defaultCopy = resolveLetterCopy(blank);
    expect(defaultCopy.opening.paragraphs).toHaveLength(4);
    expect(defaultCopy.preparation.intro).toBe("不是为了多么盛大的场面，而是因为这份心意值得被认真对待。");
  });

  it("未知占位符原样保留，支持嵌套对象与数组", () => {
    const result = resolveTokens(
      { title: "{sender} 写给 {recipient}", list: ["{sender}", "{unknown}"] },
      { sender: "林屿", recipient: "苏念" },
    );
    expect(result).toEqual({ title: "林屿 写给 苏念", list: ["林屿", "{unknown}"] });
  });

  it("情书正文拆段并解析加粗重点句", () => {
    const paragraphs = splitParagraphs(letterConfessionDemoConfig.copy.letter.content);
    expect(paragraphs.length).toBeGreaterThanOrEqual(8);
    expect(paragraphs).toContain("**我喜欢你。**");
    const emphasisParagraph = paragraphs.find((item) => item.includes("**我喜欢你。**"));
    expect(emphasisParagraph).toBeDefined();
    const segments = parseEmphasis(emphasisParagraph ?? "");
    expect(segments).toEqual([{ text: "我喜欢你。", emphasis: true }]);
    expect(parseEmphasis("普通的一句话")).toEqual([{ text: "普通的一句话", emphasis: false }]);
  });

  it("可选日期格式化：空值与非法日期返回空字符串，便于隐藏", () => {
    expect(formatLetterDate("")).toBe("");
    expect(formatLetterDate(undefined)).toBe("");
    expect(formatLetterDate("2026-02-30")).toBe("");
    expect(formatLetterDate("2026-5-20")).toBe("");
    expect(formatLetterDate("2026-05-20")).toBe("2026.05.20");
    expect(formatChineseDate("")).toBe("");
    expect(formatChineseDate("2026-02-30")).toBe("");
    expect(formatChineseDate("2026-05-20")).toBe("2026年05月20日");
    expect(todayLocalDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("表白主题模板目录同时包含电影告白与一封写给你的信", () => {
    const codes = WEB_TEMPLATE_OPTIONS.map((option) => option.code);
    expect(codes).toContain("confession-v1");
    expect(codes).toContain("confession-v2");
    const proposalGroup = getWebTemplateGroups().find((group) => group.theme === "PROPOSAL");
    expect(proposalGroup?.options).toHaveLength(2);
    expect(proposalGroup?.options.every((option) => option.formKey === "PROPOSAL")).toBe(true);
    expect(proposalGroup?.options.find((option) => option.code === "confession-v2")?.name).toBe(
      "恋爱表白 · 一封写给你的信",
    );
  });
});
