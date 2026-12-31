import { describe, expect, it } from "vitest";
import {
  initialLoveConfig,
  isSupportedTemplate,
  referencedAssetIds,
  validatePageConfig,
} from "@/lib/validators/page-config.schema";

const validConfig = {
  partnerA: "小鹿",
  partnerB: "阿屿",
  startDate: "2022-05-20",
  letter: "在一起的每一天都值得记录。",
  ending: "愿岁岁平安，年年有你",
  coverAssetId: "cover1",
  musicAssetId: "music1",
  photos: [
    { assetId: "photo1", caption: "第一次旅行" },
    { assetId: "photo2", caption: "" },
  ],
  timeline: [{ id: "t1", date: "2022-05-20", title: "在一起", description: "" }],
};

describe("页面配置校验", () => {
  it("合法配置通过并补齐默认值", () => {
    const result = validatePageConfig("love-v1", validConfig);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.photos).toHaveLength(2);
      expect(result.data.timeline[0]?.title).toBe("在一起");
    }
  });

  it("缺少称呼被拒绝", () => {
    const result = validatePageConfig("love-v1", { ...validConfig, partnerA: "" });
    expect(result.success).toBe(false);
  });

  it("不合法的起始日期被拒绝", () => {
    expect(validatePageConfig("love-v1", { ...validConfig, startDate: "2022/05/20" }).success).toBe(
      false,
    );
  });

  it("照片数量最多 24 张，超过上限被拒绝", () => {
    const photos24 = Array.from({ length: 24 }, (_item, index) => ({
      assetId: `a${index}`,
      caption: "",
    }));
    const photos25 = [...photos24, { assetId: "a24", caption: "" }];
    expect(validatePageConfig("love-v1", { ...validConfig, photos: photos24 }).success).toBe(true);
    expect(validatePageConfig("love-v1", { ...validConfig, photos: photos25 }).success).toBe(false);
  });

  it("恋爱档案与心愿清单可选，旧配置不传也能通过校验", () => {
    const parsed = validatePageConfig("love-v1", validConfig);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.facts).toEqual([]);
      expect(parsed.data.wishes).toEqual([]);
    }
    const withChapters = validatePageConfig("love-v2", {
      ...validConfig,
      facts: [{ id: "f1", label: "第一次见面", value: "朋友的生日会" }],
      wishes: [{ id: "w1", text: "一起看日出", done: true }],
    });
    expect(withChapters.success).toBe(true);
  });

  it("未登记的模板直接拒绝，避免未校验 JSON 入库", () => {
    expect(validatePageConfig("birthday-v1", validConfig).success).toBe(false);
    expect(isSupportedTemplate("love-v1")).toBe(true);
    expect(isSupportedTemplate("love-v2")).toBe(true);
    expect(isSupportedTemplate("love-v3")).toBe(true);
    expect(isSupportedTemplate("birthday-v1")).toBe(false);
    expect(validatePageConfig("love-v2", validConfig).success).toBe(true);
    expect(validatePageConfig("love-v3", validConfig).success).toBe(true);
  });

  it("提取配置引用的素材 ID，供删除前的引用检查", () => {
    const ids = referencedAssetIds(validConfig);
    expect(ids.sort()).toEqual(["cover1", "music1", "photo1", "photo2"].sort());
  });

  it("非对象配置不会抛异常", () => {
    expect(referencedAssetIds(null)).toEqual([]);
    expect(referencedAssetIds("not-an-object")).toEqual([]);
  });

  it("初始配置只包含必填项，不写入假数据", () => {
    const config = initialLoveConfig("小鹿", "阿屿", "2022-05-20");
    expect(config.letter).toBe("");
    expect(config.photos).toEqual([]);
    expect(config.coverAssetId).toBeNull();
  });
});
