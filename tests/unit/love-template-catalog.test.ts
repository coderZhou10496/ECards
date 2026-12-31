import { describe, expect, it } from "vitest";
import {
  LOVE_TEMPLATE_NAV_OPTIONS,
  RETIRED_LOVE_TEMPLATE_CODES,
} from "@/lib/love-templates";
import {
  getWebTemplateGroups,
  getWebTemplateOption,
  WEB_TEMPLATE_OPTIONS,
} from "@/lib/web-templates";

describe("恋爱纪念日模板目录（仅保留两套）", () => {
  it("对外可选目录只包含时光纪念册与时光放映厅", () => {
    const loveGroup = getWebTemplateGroups().find((group) => group.theme === "LOVE");
    expect(loveGroup?.options.map((option) => option.code)).toEqual(["love-v4", "love-v5"]);
    expect(loveGroup?.options.map((option) => option.name)).toEqual([
      "恋爱纪念日 · 时光纪念册",
      "恋爱纪念日 · 时光放映厅",
    ]);
    const allLoveCodes = WEB_TEMPLATE_OPTIONS.filter((option) => option.theme === "LOVE").map(
      (option) => option.code,
    );
    expect(allLoveCodes).toEqual(["love-v4", "love-v5"]);
  });

  it("模板切换导航只保留两套", () => {
    expect(LOVE_TEMPLATE_NAV_OPTIONS.map((option) => option.code)).toEqual(["love-v4", "love-v5"]);
    expect(LOVE_TEMPLATE_NAV_OPTIONS.map((option) => option.shortName)).toEqual([
      "时光纪念册",
      "时光放映厅",
    ]);
  });

  it("旧三套模板已下线，不再进入可选目录", () => {
    expect(RETIRED_LOVE_TEMPLATE_CODES).toEqual(["love-v1", "love-v2", "love-v3"]);
    for (const code of RETIRED_LOVE_TEMPLATE_CODES) {
      expect(WEB_TEMPLATE_OPTIONS.some((option) => option.code === code)).toBe(false);
    }
  });

  it("历史订单/网页仍能解析旧模板名称与资料表主题", () => {
    const legacy = getWebTemplateOption("love-v1");
    expect(legacy?.name).toBe("恋爱纪念日 · 经典心动");
    expect(legacy?.formKey).toBe("LOVE");
    expect(legacy?.theme).toBe("LOVE");
    expect(getWebTemplateOption("unknown-template")).toBeNull();
  });
});
