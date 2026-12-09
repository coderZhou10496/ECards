import type { OrderStatus } from "@/server/db/generated/enums";
import { Errors } from "@/server/utils/errors";

/**
 * 订单状态机（规范 3.6）。
 * 所有跳转必须经过这里判定，禁止在 service 或页面里手写 if 判断状态。
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ["ASSET_PENDING", "CANCELLED"],
  ASSET_PENDING: ["ASSET_COLLECTED", "CANCELLED"],
  // 素材不齐时允许退回「待收集素材」
  ASSET_COLLECTED: ["PRODUCING", "ASSET_PENDING", "CANCELLED"],
  PRODUCING: ["REVIEWING", "CANCELLED"],
  // 客户提了修改意见时允许退回制作中
  REVIEWING: ["TO_DELIVER", "PRODUCING", "CANCELLED"],
  TO_DELIVER: ["COMPLETED", "REVIEWING", "CANCELLED"],
  // 已完成只允许进入售后
  COMPLETED: ["AFTER_SALES"],
  // 已取消是终态，不允许恢复，避免状态与金额、退款记录脱节
  CANCELLED: [],
  AFTER_SALES: ["COMPLETED"],
};

/** 终态：用于界面提示「该订单已结束」 */
export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = ["CANCELLED"];

/** 状态跳转对应的时间戳副作用（只写一次，不覆盖已有值） */
export const ORDER_STATUS_TIMESTAMP: Partial<
  Record<OrderStatus, "confirmedAt" | "deliveredAt" | "completedAt" | "cancelledAt">
> = {
  ASSET_PENDING: "confirmedAt",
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
