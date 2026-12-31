import "server-only";
import type { CustomerCreateInput, CustomerUpdateInput } from "@/lib/validators/customer.schema";
import type { AuthContext } from "@/server/auth/guard";
import type { Prisma } from "@/server/db";
import { prisma } from "@/server/db";
import { assertPermission } from "@/server/policies/roles";
import { AUDIT_ACTIONS, writeAudit } from "@/server/services/audit.service";
import { mapCustomer, mapOrderListItem } from "@/server/mappers/business";
import { Errors } from "@/server/utils/errors";
import { buildPageResult, type Pagination } from "@/server/utils/pagination";
import type { RequestMeta } from "@/server/utils/request";
import type { CustomerDetail, CustomerDto, CustomerListItem } from "@/types/api";

const customerSelect = {
  id: true,
  name: true,
  phone: true,
  wechat: true,
  note: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CustomerSelect;

/**
 * 客户列表：仅未软删记录，支持称呼/手机号/微信模糊搜索。
 * 默认只显示在服务的客户；includeArchived 时把已停用的也带出来（列表页用「显示已停用」切换）。
 */
export async function listCustomers(
  query: { q?: string; includeArchived?: boolean },
  pagination: Pagination,
): Promise<{
  items: CustomerListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const where: Prisma.CustomerWhereInput = {
    deletedAt: null,
    ...(query.includeArchived ? {} : { archivedAt: null }),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" as const } },
            { phone: { contains: query.q } },
            { wechat: { contains: query.q } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      select: {
        ...customerSelect,
        _count: { select: { orders: true } },
        orders: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.customer.count({ where }),
  ]);

  const items: CustomerListItem[] = rows.map((row) => ({
    ...mapCustomer(row),
    orderCount: row._count.orders,
    lastOrderAt: row.orders[0]?.createdAt.toISOString() ?? null,
  }));

  return buildPageResult(items, total, pagination);
}

/** 下拉选项：新建订单/网页时选择客户（MVP 数据量小，上限 200 条；已停用不出现） */
export async function listCustomerOptions(limit = 200): Promise<{ id: string; name: string }[]> {
  return prisma.customer.findMany({
    where: { deletedAt: null, archivedAt: null },
    select: { id: true, name: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

/** 客户详情：附带最近订单，供后台直接看业务全貌 */
export async function getCustomerDetail(id: string): Promise<CustomerDetail> {
  const row = await prisma.customer.findFirst({
    where: { id, deletedAt: null },
    select: {
      ...customerSelect,
      orders: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNo: true,
          status: true,
          amountCents: true,
          title: true,
          templateCode: true,
          anniversaryUnit: true,
          anniversaryValue: true,
          createdAt: true,
          customer: { select: { id: true, name: true } },
          page: { select: { id: true, slug: true, status: true, config: true } },
          materialCollection: {
            select: {
              tokenExpiresAt: true,
              revokedAt: true,
              submittedAt: true,
              confirmedAt: true,
            },
          },
        },
      },
      _count: { select: { orders: true } },
    },
  });

  if (!row) throw Errors.notFound("客户不存在或已删除");

  return {
    ...mapCustomer(row),
    orderCount: row._count.orders,
    orders: row.orders.map(mapOrderListItem),
  };
}

export async function createCustomer(
  context: AuthContext,
  input: CustomerCreateInput,
  meta: RequestMeta,
): Promise<CustomerDto> {
  assertPermission(context.admin.role, "customer:write");

  const customer = await prisma.$transaction(async (tx) => {
    const created = await tx.customer.create({
      data: {
        name: input.name,
        phone: input.phone ?? null,
        wechat: input.wechat ?? null,
        note: input.note ?? null,
      },
      select: customerSelect,
    });

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.CUSTOMER_CREATED,
        targetType: "CUSTOMER",
        targetId: created.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { name: created.name },
      },
      tx,
    );

    return created;
  });

  return mapCustomer(customer);
}

export async function updateCustomer(
  context: AuthContext,
  id: string,
  input: CustomerUpdateInput,
  meta: RequestMeta,
): Promise<CustomerDto> {
  assertPermission(context.admin.role, "customer:write");

  const existing = await prisma.customer.findFirst({
    where: { id, deletedAt: null },
    select: customerSelect,
  });
  if (!existing) throw Errors.notFound("客户不存在或已删除");

  const changed: string[] = [];
  for (const key of ["name", "phone", "wechat", "note"] as const) {
    if (input[key] !== undefined && input[key] !== existing[key]) changed.push(key);
  }
  if (changed.length === 0) throw Errors.validation(undefined, "内容没有变化");

  const customer = await prisma.$transaction(async (tx) => {
    const updated = await tx.customer.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.wechat !== undefined ? { wechat: input.wechat } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
      },
      select: customerSelect,
    });

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.CUSTOMER_UPDATED,
        targetType: "CUSTOMER",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { changedFields: changed.join(",") },
      },
      tx,
    );

    return updated;
  });

  return mapCustomer(customer);
}

/**
 * 停用 / 恢复客户。
 * 停用后：列表默认隐藏、新建订单的下拉里不出现、不能再建订单；订单/网页/审计全部保留。
 * 这是「客户不合作了但数据要留」的正解，取代直接删客户。
 */
export async function setCustomerArchived(
  context: AuthContext,
  id: string,
  archived: boolean,
  meta: RequestMeta,
): Promise<CustomerDto> {
  assertPermission(context.admin.role, "customer:write");

  const existing = await prisma.customer.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, name: true, archivedAt: true },
  });
  if (!existing) throw Errors.notFound("客户不存在或已删除");

  if (archived && existing.archivedAt) throw Errors.validation(undefined, "该客户已经是停用状态");
  if (!archived && !existing.archivedAt) throw Errors.validation(undefined, "该客户在服务中，无需恢复");

  const customer = await prisma.$transaction(async (tx) => {
    const updated = await tx.customer.update({
      where: { id },
      data: { archivedAt: archived ? new Date() : null },
      select: customerSelect,
    });

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: archived ? AUDIT_ACTIONS.CUSTOMER_ARCHIVED : AUDIT_ACTIONS.CUSTOMER_RESTORED,
        targetType: "CUSTOMER",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { name: existing.name },
      },
      tx,
    );

    return updated;
  });

  return mapCustomer(customer);
}

/**
 * 删除客户（软删除）。
 * 有订单或网页时拒绝：这些记录仍需要客户归属，直接删会让业务数据悬空；
 * 确需停止合作，保留档案并在备注中说明即可。
 */
export async function deleteCustomer(
  context: AuthContext,
  id: string,
  meta: RequestMeta,
): Promise<{ deleted: true }> {
  assertPermission(context.admin.role, "customer:write");

  const customer = await prisma.customer.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      name: true,
      _count: { select: { orders: true, pages: true } },
    },
  });
  if (!customer) throw Errors.notFound("客户不存在或已删除");

  if (customer._count.orders > 0 || customer._count.pages > 0) {
    throw Errors.conflict(
      `该客户已有 ${customer._count.orders} 个订单、${customer._count.pages} 个网页，不能删除；如需停用请保留档案`,
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.customer.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.CUSTOMER_DELETED,
        targetType: "CUSTOMER",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { name: customer.name },
      },
      tx,
    );
  });

  return { deleted: true };
}
