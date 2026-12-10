import { describe, expect, it } from "vitest";
import { availablePageActions, nextPageStatus } from "@/lib/page-status";

describe("网页状态机", () => {
  it("草稿可发布或归档", () => {
    expect(nextPageStatus("DRAFT", "publish")).toBe("PUBLISHED");
    expect(nextPageStatus("DRAFT", "archive")).toBe("ARCHIVED");
    expect(availablePageActions("DRAFT")).toEqual(["publish", "archive"]);
  });

  it("已发布可下架为草稿或归档", () => {
    expect(nextPageStatus("PUBLISHED", "unpublish")).toBe("DRAFT");
    expect(nextPageStatus("PUBLISHED", "archive")).toBe("ARCHIVED");
    expect(availablePageActions("PUBLISHED")).toEqual(["unpublish", "archive"]);
  });

  it("已到期只能归档，不能重新发布", () => {
    expect(nextPageStatus("EXPIRED", "publish")).toBeNull();
    expect(nextPageStatus("EXPIRED", "archive")).toBe("ARCHIVED");
    expect(availablePageActions("EXPIRED")).toEqual(["archive"]);
  });

  it("已归档只能恢复为草稿，恢复后需重新发布", () => {
    expect(nextPageStatus("ARCHIVED", "restore")).toBe("DRAFT");
    expect(nextPageStatus("ARCHIVED", "publish")).toBeNull();
    expect(availablePageActions("ARCHIVED")).toEqual(["restore"]);
  });

  it("拒绝跨状态跳转", () => {
    expect(nextPageStatus("DRAFT", "unpublish")).toBeNull();
    expect(nextPageStatus("DRAFT", "restore")).toBeNull();
    expect(nextPageStatus("PUBLISHED", "publish")).toBeNull();
    expect(nextPageStatus("EXPIRED", "restore")).toBeNull();
  });
});
