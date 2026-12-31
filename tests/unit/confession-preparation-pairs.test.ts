import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { confessionDemoConfig } from "@/features/confession/confession-config";
import { ConfessionExperience } from "@/features/confession/confession-experience";
import { letterConfessionDemoConfig } from "@/features/letter-confession/letter-config";
import { LetterPreparationSection } from "@/features/letter-confession/letter-preparation";

describe("表白模板告白准备按照片数量展示片段", () => {
  it("电影告白：仅上传 1 张准备照片时只展示第 1 段准备片段", () => {
    const config = structuredClone(confessionDemoConfig);
    config.images.bouquet.src = "";
    config.images.surprise.src = "";
    config.copy.preparation.items = [
      { paragraphs: ["准备片段标记一"] },
      { paragraphs: ["准备片段标记二"] },
      { paragraphs: ["准备片段标记三"] },
    ];
    const html = renderToStaticMarkup(createElement(ConfessionExperience, { config }));
    expect(html).toContain("准备片段标记一");
    expect(html).not.toContain("准备片段标记二");
    expect(html).not.toContain("准备片段标记三");
  });

  it("一封写给你的信：仅上传 1 张准备照片时只展示第 1 段准备文案", () => {
    const config = structuredClone(letterConfessionDemoConfig);
    config.images.bouquet.src = "";
    config.images.garden.src = "";
    config.copy.preparation.captions = {
      preparation: "信笺准备片段一",
      bouquet: "信笺准备片段二",
      garden: "信笺准备片段三",
    };
    const html = renderToStaticMarkup(
      createElement(LetterPreparationSection, {
        copy: config.copy.preparation,
        images: {
          preparation: config.images.preparation,
          bouquet: config.images.bouquet,
          garden: config.images.garden,
        },
      }),
    );
    expect(html).toContain("信笺准备片段一");
    expect(html).not.toContain("信笺准备片段二");
    expect(html).not.toContain("信笺准备片段三");
  });
});
