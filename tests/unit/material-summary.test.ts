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

  it("新版恋爱纪念日模板：封面、照片、情书、重要时刻均齐全", () => {
    const summary = summarizeMaterials({
      couple: { maleName: "周建", femaleName: "王林" },
      hero: { image: "/api/public/love/slug/assets/a1", buttonText: "打开" },
      meeting: { image: "/api/public/love/slug/assets/a2", story: "相遇故事" },
      daily: { items: [] },
      dating: { items: [] },
      travel: { items: [] },
      dates: {
        items: [{ image: "/api/public/love/slug/assets/a3", title: "第一次看海" }],
      },
      letter: { body: "写给你的信" },
    });
    expect(summary).toMatchObject({ ready: true, filled: 4, total: 4, missing: [] });
  });

  it("新版恋爱纪念日模板：空章节和空内容会计入缺失项", () => {
    const summary = summarizeMaterials({
      couple: { maleName: "周建", femaleName: "王林" },
      hero: { image: "", buttonText: "打开" },
      meeting: { image: "" },
      daily: { items: [] },
      dating: { items: [] },
      travel: { items: [] },
      dates: { items: [] },
      letter: { body: "" },
    });
    expect(summary).toMatchObject({
      ready: false,
      filled: 0,
      total: 4,
      missing: ["封面", "照片", "情书", "时间轴"],
    });
  });

  it("新版恋爱表白模板：有封面、照片和信件时视为素材齐", () => {
    const summary = summarizeMaterials({
      people: { senderName: "周建", recipientName: "王林" },
      images: {
        opening: { src: "/api/public/love/slug/assets/a1", show: true },
        meeting: { src: "/api/public/love/slug/assets/a2", show: true },
        garden: { src: "", show: false },
      },
      copy: { letter: { content: "写给你的信" } },
    });
    expect(summary).toMatchObject({ ready: true, filled: 3, total: 3, missing: [] });
  });

  it("新版恋爱表白模板：未上传图片时不会误判为素材齐", () => {
    const summary = summarizeMaterials({
      people: { senderName: "周建", recipientName: "王林" },
      images: {
        opening: { src: "", show: false },
        meeting: { src: "", show: false },
      },
      copy: { letter: { content: "" } },
    });
    expect(summary).toMatchObject({
      ready: false,
      filled: 0,
      total: 3,
      missing: ["封面", "照片", "情书"],
    });
  });
});
