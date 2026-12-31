import { describe, expect, it } from "vitest";
import {
  assertTransition,
  autoOrderStatusAfterMaterialSubmitted,
  autoOrderStatusAfterPagePublished,
  buildStatusPatch,
  canTransition,
  nextStatuses,
} from "@/server/domain/order-status";
import { AppError } from "@/server/utils/errors";

describe("订单状态机（5 态精简流程）", () => {
  it("主流程正向流转：待处理 → 制作中 → 待交付 → 已完成", () => {
    expect(canTransition("PENDING", "PRODUCING")).toBe(true);
    expect(canTransition("PRODUCING", "TO_DELIVER")).toBe(true);
    expect(canTransition("TO_DELIVER", "COMPLETED")).toBe(true);
  });

  it("允许退回制作中与售后返工", () => {
    expect(canTransition("TO_DELIVER", "PRODUCING")).toBe(true);
    expect(canTransition("COMPLETED", "PRODUCING")).toBe(true);
  });

  it("禁止跳跃与终态复活", () => {
    expect(canTransition("PENDING", "TO_DELIVER")).toBe(false);
    expect(canTransition("PENDING", "COMPLETED")).toBe(false);
    expect(canTransition("PRODUCING", "COMPLETED")).toBe(false);
    expect(canTransition("CANCELLED", "PENDING")).toBe(false);
    expect(canTransition("CANCELLED", "PRODUCING")).toBe(false);
    expect(canTransition("CANCELLED", "COMPLETED")).toBe(false);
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

  it("自动流转：客户提交资料仅把待处理推进到制作中", () => {
    expect(autoOrderStatusAfterMaterialSubmitted("PENDING")).toBe("PRODUCING");
    expect(autoOrderStatusAfterMaterialSubmitted("PRODUCING")).toBeNull();
    expect(autoOrderStatusAfterMaterialSubmitted("TO_DELIVER")).toBeNull();
    expect(autoOrderStatusAfterMaterialSubmitted("COMPLETED")).toBeNull();
    expect(autoOrderStatusAfterMaterialSubmitted("CANCELLED")).toBeNull();
  });

  it("自动流转：网页发布把待处理/制作中推进到待交付", () => {
    expect(autoOrderStatusAfterPagePublished("PENDING")).toBe("TO_DELIVER");
    expect(autoOrderStatusAfterPagePublished("PRODUCING")).toBe("TO_DELIVER");
    expect(autoOrderStatusAfterPagePublished("TO_DELIVER")).toBeNull();
    expect(autoOrderStatusAfterPagePublished("COMPLETED")).toBeNull();
    expect(autoOrderStatusAfterPagePublished("CANCELLED")).toBeNull();
  });

  it("状态变更写入对应时间戳，且不覆盖首次时间", () => {
    const now = new Date("2026-12-09T10:00:00Z");

    expect(buildStatusPatch("PRODUCING", now, {})).toEqual({
      status: "PRODUCING",
      confirmedAt: now,
    });

    expect(buildStatusPatch("TO_DELIVER", now, {})).toEqual({
      status: "TO_DELIVER",
      deliveredAt: now,
    });

    const firstConfirmed = new Date("2026-12-01T10:00:00Z");
    expect(buildStatusPatch("PRODUCING", now, { confirmedAt: firstConfirmed })).toEqual({
      status: "PRODUCING",
    });

    expect(buildStatusPatch("CANCELLED", now, {})).toEqual({
      status: "CANCELLED",
      cancelledAt: now,
    });
  });
});
