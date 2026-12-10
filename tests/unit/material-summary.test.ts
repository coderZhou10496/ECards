import { describe, expect, it } from "vitest";
import { summarizeMaterials } from "@/lib/material-summary";

describe("素材齐全度（派生标记）", () => {
  it("空配置缺全部四项", () => {
    const summary = summarizeMaterials({});
    expect(summary.ready).toBe(false);
    expect(summary.filled).toBe(0);
    expect(summary.missing).toEqual(["封面", "照片", "情书", "时间轴"]);
  });

  it("四项齐了才算 ready，音乐不影响", () => {
    const summary = summarizeMaterials({
      coverAssetId: "a1",
      photos: [{ assetId: "a2" }],
      letter: "第一年的春天",
      timeline: [{ id: "t1" }],
      musicAssetId: null,
    });
    expect(summary.ready).toBe(true);
    expect(summary.filled).toBe(4);
    expect(summary.missing).toEqual([]);
  });

  it("只缺情书与时间轴", () => {
    const summary = summarizeMaterials({
      coverAssetId: "a1",
      photos: [{ assetId: "a2" }],
      letter: "   ",
      timeline: [],
    });
    expect(summary.filled).toBe(2);
    expect(summary.missing).toEqual(["情书", "时间轴"]);
  });

  it("非对象配置不抛错", () => {
    expect(summarizeMaterials(null).filled).toBe(0);
    expect(summarizeMaterials("oops").ready).toBe(false);
  });
});
