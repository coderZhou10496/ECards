import "server-only";
import type { PageCreateInput, PageUpdateInput } from "@/lib/validators/page.schema";
import {
  nextPageStatus,
  PAGE_ACTION_LABELS,
  PAGE_ACTION_PERMISSIONS,
  type PageAction,
} from "@/lib/page-status";
import { PAGE_STATUS_LABELS } from "@/lib/constants";
import {
  initialLoveConfig,
  isSupportedTemplate,
  referencedAssetIds,
  validatePageConfig,
} from "@/lib/validators/page-config.schema";
import type { AuthContext } from "@/server/auth/guard";
import { prisma } from "@/server/db";
import type { Prisma } from "@/server/db";
import { addDays, parseDateOnly, startOfDayInZone } from "@/server/utils/datetime";
import { mapAsset, mapCustomer, mapPageListItem } from "@/server/mappers/business";
import { assertPermission } from "@/server/policies/roles";
import { AUDIT_ACTIONS, writeAudit } from "@/server/services/audit.service";
import { purgeAssets } from "@/server/services/asset.service";
import { Errors } from "@/server/utils/errors";
import { buildPageResult, type Pagination } from "@/server/utils/pagination";
import type { RequestMeta } from "@/server/utils/request";
import { generateSlug } from "@/server/utils/slug";
import type { PageDetail } from "@/types/api";

const pageListSelect = {
  id: true,
  slug: true,
  title: true,
  status: true,
  expireAt: true,
  updatedAt: true,
  customer: { select: { id: true, name: true, archivedAt: true } },
  order: { select: { id: true, orderNo: true } },
  template: { select: { code: true, name: true } },
} satisfies Prisma.CustomPageSelect;

/** 有效期计算：自定义日期取当日 23:59:59.999；套餐天数从创建时刻起算 */
export function computeExpireAt(
  input: { packageDays?: number; expireAt?: string },
  now = new Date(),
): Date {
  if (input.expireAt) {
    const dayStart = startOfDayInZone(parseDateOnly(input.expireAt));
    return new Date(addDays(dayStart, 1).getTime() - 1);
  }
  if (input.packageDays) {
    return addDays(now, input.packageDays);
  }
  throw Errors.validation([{ path: "packageDays", message: "请选择套餐天数或自定义到期日" }]);
}

export async function listPages(
  query: { q?: string; status?: PageDetail["status"]; customerId?: string },
  pagination: Pagination,
) {
  const where: Prisma.CustomPageWhereInput = {
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: "insensitive" as const } },
            { slug: { contains: query.q } },
            { customer: { name: { contains: query.q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.customPage.findMany({
      where,
      select: pageListSelect,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
    prisma.customPage.count({ where }),
  ]);

  return buildPageResult(rows.map(mapPageListItem), total, pagination);
}

export async function getPageDetail(id: string): Promise<PageDetail> {
  const row = await prisma.customPage.findFirst({
    where: { id, deletedAt: null },
    select: {
      ...pageListSelect,
      config: true,
      configVersion: true,
      effectiveFrom: true,
      publishedAt: true,
      createdAt: true,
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
      assets: {
        where: { deletedAt: null },
        select: {
          id: true,
          kind: true,
          mimeType: true,
          sizeBytes: true,
          width: true,
          height: true,
          altText: true,
          sortOrder: true,
          createdAt: true,
        },
        orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!row) throw Errors.notFound("网页不存在或已删除");

  return {
    ...mapPageListItem(row),
    config: row.config,
    configVersion: row.configVersion,
    effectiveFrom: row.effectiveFrom?.toISOString() ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    customer: mapCustomer(row.customer),
    assets: row.assets.map(mapAsset),
  };
}

const SLUG_RETRY = 3;

/**
 * 创建专属网页（草稿）。一单只允许一页：
 * 这里先查一次给出友好提示，并发下由 custom_pages.orderId 唯一约束兜底。
 */
export async function createPage(
  context: AuthContext,
  input: PageCreateInput,
  meta: RequestMeta,
): Promise<PageDetail> {
  assertPermission(context.admin.role, "page:write");

  if (!isSupportedTemplate(input.templateCode)) {
    throw Errors.validation([
      { path: "templateCode", message: "该模板暂不支持，MVP 仅开放恋爱纪念日模板" },
    ]);
  }

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: { id: true, customerId: true, status: true, page: { select: { id: true } } },
  });
  if (!order) throw Errors.validation([{ path: "orderId", message: "订单不存在" }]);
  if (order.page) throw Errors.conflict("该订单已创建网页，一个订单只能生成一个网页");
  if (order.status === "CANCELLED") throw Errors.invalidTransition("已取消的订单不能创建网页");

  const template = await prisma.template.findUnique({
    where: { code: input.templateCode },
    select: { id: true, code: true, status: true, latestVersion: true },
  });
  if (!template) throw Errors.validation([{ path: "templateCode", message: "模板不存在" }]);
  if (template.status !== "ACTIVE")
    throw Errors.validation([{ path: "templateCode", message: "模板已停用" }]);

  const version = await prisma.templateVersion.findUnique({
    where: { templateId_version: { templateId: template.id, version: template.latestVersion } },
    select: { id: true },
  });
  if (!version) throw Errors.internal("模板版本数据缺失，请检查种子数据");

  const config = initialLoveConfig(input.partnerA, input.partnerB, input.startDate);
  const expireAt = computeExpireAt(input);
  const now = new Date();

  // 生效日期：留空立即生效；可以排到未来，但必须早于到期时间，否则网页永远没有可访问窗口
  const effectiveFrom = input.effectiveFrom
    ? startOfDayInZone(parseDateOnly(input.effectiveFrom))
    : now;
  if (effectiveFrom.getTime() >= expireAt.getTime()) {
    throw Errors.validation([{ path: "effectiveFrom", message: "生效日期必须早于到期时间" }]);
  }

  for (let attempt = 0; attempt < SLUG_RETRY; attempt += 1) {
    const slug = generateSlug();
    try {
      const page = await prisma.$transaction(async (tx) => {
        const created = await tx.customPage.create({
          data: {
            slug,
            title: input.title,
            orderId: order.id,
            customerId: order.customerId,
            templateId: template.id,
            templateVersionId: version.id,
            configVersion: 1,
            config: config as unknown as Prisma.InputJsonValue,
            status: "DRAFT",
            effectiveFrom,
            expireAt,
            createdById: context.admin.id,
          },
          select: { id: true },
        });

        await writeAudit(
          {
            actorId: context.admin.id,
            actorName: context.admin.username,
            action: AUDIT_ACTIONS.PAGE_CREATED,
            targetType: "PAGE",
            targetId: created.id,
            ip: meta.ip,
            userAgent: meta.userAgent,
            metadata: {
              orderId: order.id,
              templateCode: template.code,
              templateVersion: template.latestVersion,
            },
          },
          tx,
        );

        return created;
      });

      return getPageDetail(page.id);
    } catch (error) {
      const code = (error as { code?: string }).code;
      const target = (error as { meta?: { target?: string[] } }).meta?.target;

      // 一单多页：唯一约束兜底（并发下才会走到这里）
      if (code === "P2002" && target?.includes("orderId")) {
        throw Errors.conflict("该订单已创建网页，一个订单只能生成一个网页");
      }
      // slug 冲突：重新生成
      if (code === "P2002" && target?.includes("slug") && attempt < SLUG_RETRY - 1) continue;
      throw error;
    }
  }

  throw Errors.conflict("网页地址生成冲突，请重试");
}

/** 保存标题与页面配置；配置结构按模板校验，引用的素材必须属于本页 */
export async function updatePage(
  context: AuthContext,
  id: string,
  input: PageUpdateInput,
  meta: RequestMeta,
): Promise<PageDetail> {
  assertPermission(context.admin.role, "page:write");

  const page = await prisma.customPage.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      title: true,
      config: true,
      expireAt: true,
      template: { select: { code: true } },
    },
  });
  if (!page) throw Errors.notFound("网页不存在或已删除");

  const changedFields: string[] = [];
  let nextConfig: unknown | undefined;
  let nextEffectiveFrom: Date | undefined;

  if (input.title !== undefined && input.title !== page.title) {
    changedFields.push("title");
  }

  if (input.config !== undefined) {
    const result = validatePageConfig(page.template.code, input.config);
    if (!result.success) {
      throw Errors.validation([{ path: "config", message: result.message }]);
    }
    nextConfig = result.data;
    changedFields.push("config");

    const assetIds = referencedAssetIds(result.data);
    if (assetIds.length > 0) {
      const assets = await prisma.asset.findMany({
        where: { id: { in: assetIds }, pageId: page.id, deletedAt: null },
        select: { id: true },
      });
      if (assets.length !== assetIds.length) {
        throw Errors.validation([
          { path: "config", message: "配置引用了无效或不属于该网页的素材" },
        ]);
      }
    }
  }

  if (input.effectiveFrom !== undefined) {
    nextEffectiveFrom = startOfDayInZone(parseDateOnly(input.effectiveFrom));
    if (nextEffectiveFrom.getTime() >= page.expireAt.getTime()) {
      throw Errors.validation([{ path: "effectiveFrom", message: "生效日期必须早于到期时间" }]);
    }
    changedFields.push("effectiveFrom");
  }

  if (changedFields.length === 0) throw Errors.validation(undefined, "内容没有变化");

  await prisma.$transaction(async (tx) => {
    await tx.customPage.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(nextConfig !== undefined
          ? { config: nextConfig as Prisma.InputJsonValue, configVersion: 1 }
          : {}),
        ...(nextEffectiveFrom !== undefined ? { effectiveFrom: nextEffectiveFrom } : {}),
      },
    });

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.PAGE_CONFIG_UPDATED,
        targetType: "PAGE",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { changedFields: changedFields.join(",") },
      },
      tx,
    );
  });

  // 从配置里摘掉的素材同步清理（含 OSS 对象），避免云端留下无人引用的图片
  if (nextConfig !== undefined) {
    const before = new Set(referencedAssetIds(page.config));
    const after = new Set(referencedAssetIds(nextConfig));
    const removed = [...before].filter((assetId) => !after.has(assetId));
    await purgeAssets(removed, "config-removed");
  }

  return getPageDetail(id);
}

/** 动作 → 审计动作码 */
const PAGE_ACTION_AUDIT = {
  publish: AUDIT_ACTIONS.PAGE_PUBLISHED,
  unpublish: AUDIT_ACTIONS.PAGE_UNPUBLISHED,
  archive: AUDIT_ACTIONS.PAGE_ARCHIVED,
  restore: AUDIT_ACTIONS.PAGE_RESTORED,
} as const;

/**
 * 网页发布 / 下架为草稿 / 归档 / 恢复（服务端状态机唯一入口）。
 * - 权限：发布与下架需 page:publish，归档与恢复需 page:archive
 * - 并发：以「当前状态」为条件更新，状态被别处改动时返回 409，不做静默覆盖
 * - 发布前校验：未到期 + 配置结构合法，避免把半成品放给客户
 * - 归档不改变 slug，恢复并重新发布后原链接与二维码继续有效
 */
export async function transitionPageStatus(
  context: AuthContext,
  id: string,
  input: { action: PageAction; note?: string },
  meta: RequestMeta,
): Promise<PageDetail> {
  assertPermission(context.admin.role, PAGE_ACTION_PERMISSIONS[input.action]);

  const page = await prisma.customPage.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      status: true,
      expireAt: true,
      config: true,
      template: { select: { code: true } },
    },
  });
  if (!page) throw Errors.notFound("网页不存在或已删除");

  const target = nextPageStatus(page.status, input.action);
  if (!target) {
    throw Errors.invalidTransition(
      `当前状态为「${PAGE_STATUS_LABELS[page.status]}」，不能执行「${PAGE_ACTION_LABELS[input.action]}」`,
    );
  }

  const now = new Date();

  if (input.action === "publish") {
    if (page.expireAt.getTime() <= now.getTime()) {
      throw Errors.invalidTransition("网页已到期，请先调整有效期再发布");
    }
    const configCheck = validatePageConfig(page.template.code, page.config);
    if (!configCheck.success) {
      throw Errors.validation([
        { path: "config", message: `页面配置不完整，暂不能发布：${configCheck.message}` },
      ]);
    }
  }

  await prisma.$transaction(async (tx) => {
    const result = await tx.customPage.updateMany({
      where: { id, status: page.status, deletedAt: null },
      data: {
        status: target,
        ...(input.action === "publish" ? { publishedAt: now } : {}),
        ...(input.action === "unpublish" ? { publishedAt: null } : {}),
        ...(input.action === "archive" ? { archivedAt: now } : {}),
        ...(input.action === "restore" ? { archivedAt: null } : {}),
      },
    });

    if (result.count === 0) {
      throw Errors.conflict("网页状态已被其他操作改变，请刷新后重试");
    }

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: PAGE_ACTION_AUDIT[input.action],
        targetType: "PAGE",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: {
          action: input.action,
          from: page.status,
          to: target,
          ...(input.note ? { note: input.note } : {}),
        },
      },
      tx,
    );
  });

  return getPageDetail(id);
}
