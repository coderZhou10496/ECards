import { describe, expect, it } from "vitest";
import {
  assertTransition,
  buildStatusPatch,
  canTransition,
  nextStatuses,
} from "@/server/domain/order-status";
import { AppError } from "@/server/utils/errors";

describe("订单状态机", () => {
  it("按规范允许正向流转", () => {
    expect(canTransition("PENDING", "ASSET_PENDING")).toBe(true);
    expect(canTransition("ASSET_PENDING", "ASSET_COLLECTED")).toBe(true);
    expect(canTransition("ASSET_COLLECTED", "PRODUCING")).toBe(true);
    expect(canTransition("PRODUCING", "REVIEWING")).toBe(true);
    expect(canTransition("REVIEWING", "TO_DELIVER")).toBe(true);
    expect(canTransition("TO_DELIVER", "COMPLETED")).toBe(true);
    expect(canTransition("COMPLETED", "AFTER_SALES")).toBe(true);
    expect(canTransition("AFTER_SALES", "COMPLETED")).toBe(true);
  });

  it("允许业务需要的退回（审核退回制作、素材退回收集）", () => {
    expect(canTransition("REVIEWING", "PRODUCING")).toBe(true);
    expect(canTransition("ASSET_COLLECTED", "ASSET_PENDING")).toBe(true);
    expect(canTransition("TO_DELIVER", "REVIEWING")).toBe(true);
  });

  it("禁止跳跃与终态复活", () => {
    expect(canTransition("PENDING", "PRODUCING")).toBe(false);
    expect(canTransition("PENDING", "COMPLETED")).toBe(false);
    expect(canTransition("CANCELLED", "PENDING")).toBe(false);
    expect(canTransition("CANCELLED", "COMPLETED")).toBe(false);
    expect(canTransition("COMPLETED", "PENDING")).toBe(false);
  });

  it("非法跳转抛 409 业务错误", () => {
    try {
      assertTransition("PENDING", "COMPLETED");
      throw new Error("不应到达这里");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe("INVALID_STATE_TRANSITION");
      expect((error as AppError).status).toBe(409);
    }
  });

  it("同一状态重复操作被拒绝", () => {
    expect(() => assertTransition("PRODUCING", "PRODUCING")).toThrowError(/已处于该状态/);
  });

  it("终态没有可选下一步", () => {
    expect(nextStatuses("CANCELLED")).toHaveLength(0);
  });

  it("状态变更写入对应时间戳，且不覆盖首次时间", () => {
    const now = new Date("2026-12-09T10:00:00Z");

    expect(buildStatusPatch("ASSET_PENDING", now, {})).toEqual({
      status: "ASSET_PENDING",
      confirmedAt: now,
    });

    const firstConfirmed = new Date("2026-12-01T10:00:00Z");
    expect(buildStatusPatch("ASSET_PENDING", now, { confirmedAt: firstConfirmed })).toEqual({
      status: "ASSET_PENDING",
    });

    expect(buildStatusPatch("CANCELLED", now, {})).toEqual({
      status: "CANCELLED",
      cancelledAt: now,
    });

    // 没有时间戳副作用的状态只改 status
    expect(buildStatusPatch("PRODUCING", now, {})).toEqual({ status: "PRODUCING" });
  });
});
