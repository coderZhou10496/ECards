import { describe, expect, it } from "vitest";
import { LOVE_QUOTES, PROPOSAL_QUOTES, randomLoveQuote } from "@/lib/love-quotes";

describe("照片配文情话库", () => {
  it("恋爱纪念日和恋爱表白主题各 30 句，且都不超过 30 个汉字", () => {
    expect(LOVE_QUOTES).toHaveLength(30);
    expect(PROPOSAL_QUOTES).toHaveLength(30);
    for (const quote of [...LOVE_QUOTES, ...PROPOSAL_QUOTES]) {
      expect(quote.length).toBeGreaterThan(0);
      expect(quote.length).toBeLessThanOrEqual(30);
    }
  });

  it("按主题随机返回对应情话，并避免连续返回当前这句", () => {
    const current = LOVE_QUOTES[0]!;
    for (let i = 0; i < 20; i += 1) {
      const next = randomLoveQuote("LOVE", current);
      expect(LOVE_QUOTES).toContain(next);
      expect(next).not.toBe(current);
    }
    expect(PROPOSAL_QUOTES).toContain(randomLoveQuote("PROPOSAL"));
  });
});
