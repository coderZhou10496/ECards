import { describe, expect, it } from "vitest";
import { decidePageAccess } from "@/lib/page-access";

const now = new Date("2026-12-10T00:00:00Z");
const future = new Date("2027-01-09T00:00:00Z");
const past = new Date("2026-12-09T23:59:59Z");

describe("decidePageAccess", () => {
  it("已发布且未到期可访问", () => {
    expect(decidePageAccess({ status: "PUBLISHED", expireAt: future, now })).toBe("ok");
  });

  it("已发布但服务端时间超过 expireAt 视为到期", () => {
    expect(decidePageAccess({ status: "PUBLISHED", expireAt: past, now })).toBe("expired");
    expect(decidePageAccess({ status: "PUBLISHED", expireAt: now, now })).toBe("expired");
  });

  it("状态为 EXPIRED 一律到期", () => {
    expect(decidePageAccess({ status: "EXPIRED", expireAt: future, now })).toBe("expired");
  });

  it("草稿、暂停、归档都按不可用处理", () => {
    for (const status of ["DRAFT", "PAUSED", "ARCHIVED"] as const) {
      expect(decidePageAccess({ status, expireAt: future, now })).toBe("unavailable");
    }
  });

  it("预览不看状态与到期时间", () => {
    expect(decidePageAccess({ status: "DRAFT", expireAt: past, now, preview: true })).toBe("ok");
    expect(decidePageAccess({ status: "EXPIRED", expireAt: past, now, preview: true })).toBe("ok");
  });
});
