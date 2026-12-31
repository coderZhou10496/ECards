import type { OrderStatus } from "@/server/db/generated/enums";
import { Errors } from "@/server/utils/errors";

/**
 * 订单状态机（5 态精简流程）。
 * 所有跳转必须经过这里判定，禁止在 service 或页面里手写 if 判断状态。
 *
 * 主流程：待处理 → 制作中 → 待交付 → 已完成
 * 已取消为终态；待交付可退回制作中，已完成可重新进入制作中处理售后返工。
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  // 新订单待确认；客户提交资料后也会自动进入制作中
  PENDING: ["PRODUCING", "CANCELLED"],
  // 制作中；网页发布后会自动进入待交付
  PRODUCING: ["TO_DELIVER", "CANCELLED"],
  // 客户提出修改意见时可退回制作中
  TO_DELIVER: ["COMPLETED", "PRODUCING", "CANCELLED"],
  // 已完成后如需售后返工，可重新进入制作中
  COMPLETED: ["PRODUCING"],
  // 已取消是终态，不允许恢复，避免状态与金额、退款记录脱节
  CANCELLED: [],
};

/** 终态：用于界面提示「该订单已结束」 */
export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = ["CANCELLED"];

/** 状态跳转对应的时间戳副作用（只写一次，不覆盖已有值） */
export const ORDER_STATUS_TIMESTAMP: Partial<
  Record<OrderStatus, "confirmedAt" | "deliveredAt" | "completedAt" | "cancelledAt">
> = {
  PRODUCING: "confirmedAt",
  TO_DELIVER: "deliveredAt",
  COMPLETED: "completedAt",
  CANCELLED: "cancelledAt",
};

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from] ?? [];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return nextStatuses(from).includes(to);
}

/** 非法跳转抛 409（不是 422：请求本身合法，是业务状态不允许） */
export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (from === to) {
    throw Errors.invalidTransition("订单已处于该状态，无需重复操作");
  }
  if (!canTransition(from, to)) {
    throw Errors.invalidTransition("当前状态不允许该操作，请刷新后重试");
  }
}

export type OrderStatusPatch = {
  status: OrderStatus;
  confirmedAt?: Date;
  deliveredAt?: Date;
  completedAt?: Date;
  cancelledAt?: Date;
};

/** 构造状态变更时要写入的字段（已有时间戳不覆盖，保留首次发生时间） */
export function buildStatusPatch(
  to: OrderStatus,
  now: Date,
  existing: Partial<
    Record<"confirmedAt" | "deliveredAt" | "completedAt" | "cancelledAt", Date | null>
  >,
): OrderStatusPatch {
  const field = ORDER_STATUS_TIMESTAMP[to];
  if (!field || existing[field]) return { status: to };
  return { status: to, [field]: now } as OrderStatusPatch;
}

/**
 * 自动流转规则：客户提交资料后，待处理订单自动进入制作中。
 * 其他状态不变，避免客户重复提交把已进入待交付/已完成的订单拉回制作中。
 */
export function autoOrderStatusAfterMaterialSubmitted(
  from: OrderStatus,
): "PRODUCING" | null {
  return from === "PENDING" ? "PRODUCING" : null;
}

/**
 * 自动流转规则：网页发布后，待处理 / 制作中订单自动进入待交付。
 * 已处于待交付、已完成或已取消的订单不自动变更。
 */
export function autoOrderStatusAfterPagePublished(
  from: OrderStatus,
): "TO_DELIVER" | null {
  return from === "PENDING" || from === "PRODUCING" ? "TO_DELIVER" : null;
}
