import "server-only";
import type { AuthContext } from "@/server/auth/guard";
import type { Prisma } from "@/server/db";
import { prisma } from "@/server/db";
import { assertTransition, buildStatusPatch, nextStatuses } from "@/server/domain/order-status";
import { mapCustomer, mapOrderListItem } from "@/server/mappers/business";
import { assertPermission } from "@/server/policies/roles";
import { AUDIT_ACTIONS, listTargetHistory, writeAudit } from "@/server/services/audit.service";
import { Errors } from "@/server/utils/errors";
import { withIdempotency } from "@/server/utils/idempotency";
import { generateOrderNo } from "@/server/utils/order-no";
import { buildPageResult, type Pagination } from "@/server/utils/pagination";
import type { RequestMeta } from "@/server/utils/request";
import type { OrderDetail, OrderListItem, OrderStatusKey } from "@/types/api";

/**
 * 服务层入参：与 zod schema 的输出结构一致，但可选字段声明为可选，
 * 便于调用方（含测试）直接传业务对象。真正的校验仍在 Route Handler 的 schema 层。
 */
export type OrderCreateData = {
  customerId: string;
  title?: string;
  amountCents: number;
  packageDays?: number | null;
  note?: string;
};

export type OrderUpdateData = {
  title?: string;
  amountCents?: number;
  packageDays?: number | null;
  note?: string;
};

export type OrderTransitionData = {
  to: OrderStatusKey;
  note?: string;
};

const orderListSelect = {
  id: true,
  orderNo: true,
  status: true,
  amountCents: true,
  packageDays: true,
  title: true,
  createdAt: true,
  customer: { select: { id: true, name: true, archivedAt: true } },
  page: { select: { id: true, slug: true, status: true, config: true } },
} satisfies Prisma.OrderSelect;

export async function listOrders(
  query: { q?: string; status?: OrderStatusKey; customerId?: string },
  pagination: Pagination,
) {
  const where: Prisma.OrderWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.q
      ? {
          OR: [
            { orderNo: { contains: query.q, mode: "insensitive" as const } },
            { title: { contains: query.q, mode: "insensitive" as const } },
            { customer: { name: { contains: query.q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where,
      select: orderListSelect,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.order.count({ where }),
  ]);

  return buildPageResult(rows.map(mapOrderListItem), total, pagination);
}

export async function getOrderDetail(id: string): Promise<OrderDetail> {
  const row = await prisma.order.findUnique({
    where: { id },
    select: {
      ...orderListSelect,
      note: true,
      currency: true,
      confirmedAt: true,
      deliveredAt: true,
      completedAt: true,
      cancelledAt: true,
      updatedAt: true,
      customer: {
        select: {
          id: true,
          name: true,
          phone: true,
          wechat: true,
          note: true,
          archivedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!row) throw Errors.notFound("订单不存在");

  const history = await listTargetHistory("ORDER", id, 30);

  return {
    ...mapOrderListItem(row),
    note: row.note,
    currency: row.currency,
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    deliveredAt: row.deliveredAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    customer: mapCustomer(row.customer),
    history,
    nextStatuses: [...nextStatuses(row.status)] as OrderStatusKey[],
  };
}

const ORDER_NO_RETRY = 3;

/**
 * 创建订单。
 * - 事务：订单落库 + 操作日志一起提交
 * - 幂等：同一 Idempotency-Key 重复提交返回首次结果
 * - 订单号冲突：整笔事务重试（PG 事务内语句失败后无法继续，只能重开）
 */
export async function createOrder(
  context: AuthContext,
  input: OrderCreateData,
  meta: RequestMeta,
  idempotencyKey: string | null,
): Promise<{ order: OrderListItem; replayed: boolean }> {
  assertPermission(context.admin.role, "order:write");

  const customer = await prisma.customer.findFirst({
    where: { id: input.customerId, deletedAt: null },
    select: { id: true, name: true, archivedAt: true },
  });
  if (!customer) throw Errors.validation([{ path: "customerId", message: "客户不存在或已删除" }]);
  if (customer.archivedAt) {
    throw Errors.validation([{ path: "customerId", message: "客户已停用，请先在客户详情恢复" }]);
  }

  const { data, replayed } = await withIdempotency(
    {
      scope: "orders:create",
      key: idempotencyKey,
      adminId: context.admin.id,
      payload: input,
    },
    async () => {
      for (let attempt = 0; attempt < ORDER_NO_RETRY; attempt += 1) {
        const orderNo = generateOrderNo();
        try {
          const order = await prisma.$transaction(async (tx) => {
            const created = await tx.order.create({
              data: {
                orderNo,
                customerId: input.customerId,
                amountCents: input.amountCents,
                packageDays: input.packageDays ?? null,
                title: input.title ?? null,
                note: input.note ?? null,
                createdById: context.admin.id,
                status: "PENDING",
              },
              select: orderListSelect,
            });

            await writeAudit(
              {
                actorId: context.admin.id,
                actorName: context.admin.username,
                action: AUDIT_ACTIONS.ORDER_CREATED,
                targetType: "ORDER",
                targetId: created.id,
                ip: meta.ip,
                userAgent: meta.userAgent,
                metadata: {
                  orderNo: created.orderNo,
                  amountCents: created.amountCents,
                  customerId: created.customer.id,
                },
              },
              tx,
            );

            return created;
          });

          return { data: mapOrderListItem(order), resourceId: order.id };
        } catch (error) {
          const code = (error as { code?: string }).code;
          const target = (error as { meta?: { target?: string[] } }).meta?.target;
          const isOrderNoConflict =
            code === "P2002" &&
            (!target || target.includes("orderNo") || target.includes("order_no"));
          if (!isOrderNoConflict || attempt === ORDER_NO_RETRY - 1) throw error;
        }
      }

      throw Errors.conflict("订单号生成冲突，请重试");
    },
  );

  return { order: data, replayed };
}

export async function updateOrder(
  context: AuthContext,
  id: string,
  input: OrderUpdateData,
  meta: RequestMeta,
): Promise<OrderListItem> {
  assertPermission(context.admin.role, "order:write");

  const existing = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      title: true,
      amountCents: true,
      packageDays: true,
      note: true,
    },
  });
  if (!existing) throw Errors.notFound("订单不存在");
  if (existing.status === "CANCELLED") {
    throw Errors.invalidTransition("已取消的订单不可修改");
  }

  const changed: string[] = [];
  if (input.title !== undefined && input.title !== existing.title) changed.push("title");
  if (input.amountCents !== undefined && input.amountCents !== existing.amountCents) {
    changed.push("amountCents");
  }
  if (input.note !== undefined && input.note !== existing.note) changed.push("note");
  if (input.packageDays !== undefined && input.packageDays !== existing.packageDays) {
    changed.push("packageDays");
  }
  if (changed.length === 0) throw Errors.validation(undefined, "内容没有变化");

  const order = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
        ...(input.packageDays !== undefined ? { packageDays: input.packageDays } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
      },
      select: orderListSelect,
    });

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.ORDER_UPDATED,
        targetType: "ORDER",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: {
          changedFields: changed.join(","),
          ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
        },
      },
      tx,
    );

    return updated;
  });

  return mapOrderListItem(order);
}

/** 状态流转：先按状态机校验，再用 status 条件更新做乐观锁，防止并发跳转 */
export async function transitionOrder(
  context: AuthContext,
  id: string,
  input: OrderTransitionData,
  meta: RequestMeta,
): Promise<OrderDetail> {
  assertPermission(context.admin.role, "order:transition");

  const existing = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      confirmedAt: true,
      deliveredAt: true,
      completedAt: true,
      cancelledAt: true,
    },
  });
  if (!existing) throw Errors.notFound("订单不存在");

  assertTransition(existing.status, input.to);
  const patch = buildStatusPatch(input.to, new Date(), existing);

  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id, status: existing.status },
      data: patch,
    });

    if (updated.count === 0) {
      throw Errors.conflict("订单状态已被其他操作修改，请刷新后重试");
    }

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.ORDER_STATUS_CHANGED,
        targetType: "ORDER",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: {
          from: existing.status,
          to: input.to,
          ...(input.note ? { note: input.note } : {}),
        },
      },
      tx,
    );
  });

  return getOrderDetail(id);
}

/** 可创建网页的订单：未取消且尚未建页（一单一页） */
export async function listPageableOrders(limit = 100): Promise<
  {
    id: string;
    orderNo: string;
    status: string;
    customerId: string;
    customerName: string;
    hasPage: boolean;
  }[]
> {
  const rows = await prisma.order.findMany({
    where: { status: { not: "CANCELLED" } },
    select: {
      id: true,
      orderNo: true,
      status: true,
      customer: { select: { id: true, name: true } },
      page: { select: { id: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return rows.map((row) => ({
    id: row.id,
    orderNo: row.orderNo,
    status: row.status,
    customerId: row.customer.id,
    customerName: row.customer.name,
    hasPage: row.page !== null,
  }));
}
