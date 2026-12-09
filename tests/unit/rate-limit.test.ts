import { beforeEach, describe, expect, it } from "vitest";
import { consume, resetAll } from "@/server/auth/rate-limit";

const WINDOW = 10 * 60 * 1000;

describe("登录限流（进程内滑动窗口）", () => {
  beforeEach(() => {
    resetAll();
  });

  it("窗口内前 5 次允许，第 6 次拒绝", () => {
    const now = 1_800_000_000_000;
    const key = "login:1.2.3.4:owner";

    for (let i = 0; i < 5; i += 1) {
      expect(consume(key, 5, WINDOW, now).allowed).toBe(true);
    }

    const blocked = consume(key, 5, WINDOW, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("不同 IP 或不同账号互不影响", () => {
    const now = 1_800_000_000_000;
    for (let i = 0; i < 5; i += 1) consume("login:1.1.1.1:owner", 5, WINDOW, now);
    expect(consume("login:1.1.1.1:owner", 5, WINDOW, now).allowed).toBe(false);

    expect(consume("login:2.2.2.2:owner", 5, WINDOW, now).allowed).toBe(true);
    expect(consume("login:1.1.1.1:other", 5, WINDOW, now).allowed).toBe(true);
  });

  it("窗口到期后重新计数", () => {
    const now = 1_800_000_000_000;
    for (let i = 0; i < 5; i += 1) consume("k", 5, WINDOW, now);
    expect(consume("k", 5, WINDOW, now).allowed).toBe(false);

    const afterWindow = now + WINDOW + 1;
    expect(consume("k", 5, WINDOW, afterWindow).allowed).toBe(true);
  });

  it("剩余次数随消费递减", () => {
    const now = 1_800_000_000_000;
    expect(consume("r", 3, WINDOW, now).remaining).toBe(2);
    expect(consume("r", 3, WINDOW, now).remaining).toBe(1);
    expect(consume("r", 3, WINDOW, now).remaining).toBe(0);
    expect(consume("r", 3, WINDOW, now).remaining).toBe(0);
  });
});
