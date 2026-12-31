import "server-only";
import type { AuthContext } from "@/server/auth/guard";
import type { Prisma } from "@/server/db";
import { prisma } from "@/server/db";
import { assertTransition, buildStatusPatch, nextStatuses } from "@/server/domain/order-status";
import { mapCustomer, mapOrderListItem } from "@/server/mappers/business";
import { assertPermission } from "@/server/policies/roles";
import { AUDIT_ACTIONS, listTargetHistory, writeAudit } from "@/server/services/audit.service";
import type { MaterialFormKey } from "@/lib/material-forms";
import {
  anniversaryTargetForOrder,
  type AnniversaryUnit,
} from "@/lib/anniversary-target";
import { getWebTemplateOption } from "@/lib/web-templates";
import { removeStoredObject } from "@/server/services/asset.service";
import { getOrderMaterialCollection } from "@/server/services/material-collection.service";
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
  /** 订单选择的网页模板（决定资料收集表单主题） */
  templateCode: string;
  /** 恋爱纪念日目标：按周年或在一起第几天；不传默认一周年 */
  anniversaryUnit?: AnniversaryUnit;
  anniversaryValue?: number;
  title?: string;
  amountCents: number;
  note?: string;
};

export type OrderUpdateData = {
  templateCode?: string;
  anniversaryUnit?: AnniversaryUnit;
  anniversaryValue?: number;
  title?: string;
  amountCents?: number;
  note?: string;
};

function resolveOrderAnniversary(
  formKey: MaterialFormKey | null | undefined,
  unit?: string | null,
  value?: number | null,
): { anniversaryUnit: AnniversaryUnit; anniversaryValue: number } | null {
  const target = anniversaryTargetForOrder(formKey, unit, value);
  return target ? { anniversaryUnit: target.unit, anniversaryValue: target.value } : null;
}

type ResolvedOrderTemplate = {
  templateCode: string;
  formKey: MaterialFormKey;
};

/** 校验模板存在、已启用，并由模板主题派生资料表单类型 */
async function resolveOrderTemplate(templateCode: string): Promise<ResolvedOrderTemplate> {
  const option = getWebTemplateOption(templateCode);
  if (!option) {
    throw Errors.validation([{ path: "templateCode", message: "请选择有效的网页模板" }]);
  }
  const template = await prisma.template.findUnique({
    where: { code: option.code },
    select: { status: true },
  });
  if (!template) {
    throw Errors.validation([
      { path: "templateCode", message: "模板不存在，请确认已执行模板种子数据" },
    ]);
  }
  if (template.status !== "ACTIVE") {
    throw Errors.validation([{ path: "templateCode", message: "模板已停用，请选择其他模板" }]);
  }
  return { templateCode: option.code, formKey: option.formKey };
}

export type OrderTransitionData = {
  to: OrderStatusKey;
  note?: string;
};

const orderListSelect = {
  id: true,
  orderNo: true,
  status: true,
  amountCents: true,
  title: true,
  templateCode: true,
  anniversaryUnit: true,
  anniversaryValue: true,
  createdAt: true,
  customer: { select: { id: true, name: true, archivedAt: true } },
  page: { select: { id: true, slug: true, status: true, config: true } },
  materialCollection: {
    select: { tokenExpiresAt: true, revokedAt: true, submittedAt: true, confirmedAt: true },
  },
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

  const [history, materialCollection] = await Promise.all([
    listTargetHistory("ORDER", id, 30),
    getOrderMaterialCollection(id),
  ]);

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
    materialCollection,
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

  const template = await resolveOrderTemplate(input.templateCode);
  const anniversary = resolveOrderAnniversary(template.formKey, input.anniversaryUnit, input.anniversaryValue);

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
                title: input.title ?? null,
                note: input.note ?? null,
                templateCode: template.templateCode,
                formKey: template.formKey,
                anniversaryUnit: anniversary?.anniversaryUnit ?? null,
                anniversaryValue: anniversary?.anniversaryValue ?? null,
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
                  templateCode: template.templateCode,
                  formKey: template.formKey,
                  anniversaryUnit: anniversary?.anniversaryUnit ?? null,
                  anniversaryValue: anniversary?.anniversaryValue ?? null,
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
      note: true,
      templateCode: true,
      formKey: true,
      anniversaryUnit: true,
      anniversaryValue: true,
      materialCollection: {
        select: { id: true, submittedAt: true, confirmedAt: true, formKey: true },
      },
    },
  });
  if (!existing) throw Errors.notFound("订单不存在");
  if (existing.status === "CANCELLED") {
    throw Errors.invalidTransition("已取消的订单不可修改");
  }

  const changed: string[] = [];
  let templatePatch: ResolvedOrderTemplate | null = null;
  if (
    input.templateCode !== undefined &&
    (input.templateCode !== existing.templateCode || !existing.formKey)
  ) {
    const nextTemplate = await resolveOrderTemplate(input.templateCode);
    // 历史订单没有 Order.formKey，用已发链接固化的 formKey 兜底判断，避免补选同主题模板被误拦
    const currentFormKey =
      existing.formKey ?? existing.materialCollection?.formKey ?? null;
    const formKeyChanged = currentFormKey !== nextTemplate.formKey;
    if (formKeyChanged && existing.materialCollection?.submittedAt) {
      throw Errors.conflict(
        "客户已提交当前主题的资料，暂不能更换主题模板；如确需更换主题，请新建订单重新收集资料。",
      );
    }
    templatePatch = nextTemplate;
    if (input.templateCode !== existing.templateCode) changed.push("templateCode");
  }
  const finalFormKey = templatePatch?.formKey ?? existing.formKey;
  let anniversaryPatch: { anniversaryUnit: string | null; anniversaryValue: number | null } | null = null;
  if (finalFormKey === "LOVE") {
    const hasInput =
      input.anniversaryUnit !== undefined && input.anniversaryValue !== undefined;
    const templateBecameLove =
      templatePatch !== null && (existing.formKey !== "LOVE" || existing.anniversaryUnit === null);
    if (hasInput || templateBecameLove) {
      const target = resolveOrderAnniversary(
        "LOVE",
        hasInput ? input.anniversaryUnit : existing.anniversaryUnit,
        hasInput ? input.anniversaryValue : existing.anniversaryValue,
      )!;
      anniversaryPatch = { anniversaryUnit: target.anniversaryUnit, anniversaryValue: target.anniversaryValue };
    }
  } else if (existing.anniversaryUnit !== null || existing.anniversaryValue !== null) {
    anniversaryPatch = { anniversaryUnit: null, anniversaryValue: null };
  }
  if (
    anniversaryPatch &&
    (anniversaryPatch.anniversaryUnit !== existing.anniversaryUnit ||
      anniversaryPatch.anniversaryValue !== existing.anniversaryValue)
  ) {
    changed.push("anniversaryTarget");
  }
  if (input.title !== undefined && input.title !== existing.title) changed.push("title");
  if (input.amountCents !== undefined && input.amountCents !== existing.amountCents) {
    changed.push("amountCents");
  }
  if (input.note !== undefined && input.note !== existing.note) changed.push("note");
  if (changed.length === 0 && !templatePatch) {
    throw Errors.validation(undefined, "内容没有变化");
  }

  const order = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.update({
      where: { id },
      data: {
        ...(templatePatch
          ? { templateCode: templatePatch.templateCode, formKey: templatePatch.formKey }
          : {}),
        ...(anniversaryPatch
          ? {
              anniversaryUnit: anniversaryPatch.anniversaryUnit,
              anniversaryValue: anniversaryPatch.anniversaryValue,
            }
          : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
      },
      select: orderListSelect,
    });

    // 客户尚未提交资料：主题变化时同步存量资料收集链接的表单类型，避免链接仍展示旧表单
    if (
      templatePatch &&
      existing.materialCollection &&
      existing.materialCollection.formKey !== templatePatch.formKey
    ) {
      await tx.materialCollection.update({
        where: { orderId: id },
        data: { formKey: templatePatch.formKey },
      });
    }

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
          changedFields: changed.length > 0 ? changed.join(",") : "templateCode",
          ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
          ...(templatePatch
            ? {
                previousTemplateCode: existing.templateCode,
                templateCode: templatePatch.templateCode,
                formKey: templatePatch.formKey,
              }
            : {}),
          ...(anniversaryPatch
            ? {
                anniversaryUnit: anniversaryPatch.anniversaryUnit,
                anniversaryValue: anniversaryPatch.anniversaryValue,
              }
            : {}),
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

    // 订单取消：关联网页（一单一页）同步归档，避免客户仍能打开已取消订单的页面
    if (input.to === "CANCELLED") {
      const page = await tx.customPage.findUnique({
        where: { orderId: id },
        select: { id: true, status: true, deletedAt: true },
      });
      if (page && page.deletedAt === null && page.status !== "ARCHIVED") {
        await tx.customPage.update({
          where: { id: page.id },
          data: { status: "ARCHIVED", archivedAt: new Date() },
        });
        await writeAudit(
          {
            actorId: context.admin.id,
            actorName: context.admin.username,
            action: AUDIT_ACTIONS.PAGE_ARCHIVED,
            targetType: "PAGE",
            targetId: page.id,
            ip: meta.ip,
            userAgent: meta.userAgent,
            metadata: {
              reason: "order_cancelled",
              orderId: id,
              from: page.status,
            },
          },
          tx,
        );
      }
    }
  });

  return getOrderDetail(id);
}

/**
 * 永久删除订单（仅允许已取消的订单）。
 * - 事务内删除订单关联的资料收集、关联网页、网页续费记录与全部关联素材；
 * - 素材同时涵盖客户通过资料收集上传到订单的照片和挂在该网页下的素材（含历史已软删记录）；
 * - 事务提交后逐张清理对象存储（OSS / 本地磁盘），失败只记日志，不回滚订单删除；
 * - 客户档案保留，不随订单删除。
 */
export async function deleteOrder(
  context: AuthContext,
  id: string,
  meta: RequestMeta,
): Promise<{ deleted: true; removedAssetCount: number }> {
  assertPermission(context.admin.role, "order:write");

  let assetsToRemove: { id: string; objectKey: string; bucket: string }[] = [];

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      select: {
        id: true,
        orderNo: true,
        status: true,
        page: {
          select: {
            id: true,
            slug: true,
            assets: { select: { id: true, objectKey: true, bucket: true } },
          },
        },
        assets: { select: { id: true, objectKey: true, bucket: true } },
      },
    });
    if (!order) throw Errors.notFound("订单不存在");
    if (order.status !== "CANCELLED") {
      throw Errors.invalidTransition("只有已取消的订单可以删除，请先取消订单");
    }

    const page = order.page;
    const assetMap = new Map<string, { id: string; objectKey: string; bucket: string }>();
    for (const asset of [...order.assets, ...(page?.assets ?? [])]) {
      assetMap.set(asset.id, asset);
    }
    assetsToRemove = [...assetMap.values()];

    if (page) {
      await tx.renewal.deleteMany({ where: { pageId: page.id } });
    }
    if (assetsToRemove.length > 0) {
      await tx.asset.deleteMany({
        where: { id: { in: assetsToRemove.map((asset) => asset.id) } },
      });
    }
    if (page) {
      await tx.customPage.delete({ where: { id: page.id } });
    }
    await tx.materialCollection.deleteMany({ where: { orderId: id } });
    await tx.order.delete({ where: { id } });

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.ORDER_DELETED,
        targetType: "ORDER",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: {
          orderNo: order.orderNo,
          pageDeleted: Boolean(page),
          pageSlug: page?.slug ?? null,
          removedAssetCount: assetsToRemove.length,
        },
      },
      tx,
    );
  });

  for (const asset of assetsToRemove) {
    await removeStoredObject(asset.objectKey, asset.bucket);
  }

  return { deleted: true, removedAssetCount: assetsToRemove.length };
}

export async function listPageableOrders(limit = 100): Promise<
  {
    id: string;
    orderNo: string;
    status: string;
    customerId: string;
    customerName: string;
    hasPage: boolean;
    templateCode: string | null;
    templateName: string;
    templateTheme: string | null;
    templateSupportsPageCreation: boolean;
    anniversaryTarget: { unit: AnniversaryUnit; value: number } | null;
    materialSubmitted: boolean;
    materialSubmittedAt: string | null;
    suggestedTitle: string;
    materialPreview: {
      senderName: string;
      recipientName: string;
      importantDate: string | null;
      firstMeetingDate: string | null;
      photoCount: number;
    } | null;
  }[]
> {
  const rows = await prisma.order.findMany({
    where: { status: { not: "CANCELLED" } },
    select: {
      id: true,
      orderNo: true,
      status: true,
      templateCode: true,
      anniversaryUnit: true,
      anniversaryValue: true,
      customer: { select: { id: true, name: true } },
      page: { select: { id: true } },
      materialCollection: {
        select: { formKey: true, submittedAt: true, data: true },
      },
      _count: { select: { assets: { where: { kind: "IMAGE", deletedAt: null } } } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return rows.map((row) => {
    const option = row.templateCode ? getWebTemplateOption(row.templateCode) : null;
    const submitted = Boolean(row.materialCollection?.submittedAt && row.materialCollection.data);
    let preview: {
      senderName: string;
      recipientName: string;
      importantDate: string | null;
      firstMeetingDate: string | null;
      photoCount: number;
    } | null = null;

    if (submitted && row.materialCollection?.data && typeof row.materialCollection.data === "object") {
      const data = row.materialCollection.data as Record<string, unknown>;
      const senderName = typeof data.senderName === "string" ? data.senderName : "";
      const recipientName = typeof data.recipientName === "string" ? data.recipientName : "";
      if (senderName && recipientName) {
        preview = {
          senderName,
          recipientName,
          importantDate: typeof data.importantDate === "string" ? data.importantDate : null,
          firstMeetingDate: typeof data.firstMeetingDate === "string" ? data.firstMeetingDate : null,
          photoCount: row._count.assets,
        };
      }
    }

    return {
      id: row.id,
      orderNo: row.orderNo,
      status: row.status,
      customerId: row.customer.id,
      customerName: row.customer.name,
      hasPage: row.page !== null,
      templateCode: row.templateCode,
      templateName: option?.name ?? (row.templateCode ? row.templateCode : "未选择模板"),
      templateTheme: option?.theme ?? null,
      templateSupportsPageCreation: option?.supportsPageCreation ?? false,
      anniversaryTarget: anniversaryTargetForOrder(
        option?.formKey,
        row.anniversaryUnit,
        row.anniversaryValue,
      ),
      materialSubmitted: submitted,
      materialSubmittedAt: row.materialCollection?.submittedAt?.toISOString() ?? null,
      suggestedTitle: preview
        ? `${preview.senderName} & ${preview.recipientName} 的专属网页`
        : `${row.customer.name} 的专属网页`,
      materialPreview: preview,
    };
  });
}
