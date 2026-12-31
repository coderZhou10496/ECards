import "server-only";
import type { PageCreateInput, PageUpdateInput } from "@/lib/validators/page.schema";
import {
  isMaterialFormKey,
  resolveMaterialFormKey,
  type MaterialSubmissionData,
} from "@/lib/material-forms";
import { parseStoredMaterialSubmission } from "@/lib/validators/material.schema";
import { getWebTemplateOption } from "@/lib/web-templates";
import {
  buildGeneratedTemplateConfig,
  defaultGeneratedPageTitle,
  type GeneratorPhoto,
} from "@/lib/generated-template-config";
import { anniversaryTargetForOrder } from "@/lib/anniversary-target";
import {
  nextPageStatus,
  PAGE_ACTION_LABELS,
  PAGE_ACTION_PERMISSIONS,
  type PageAction,
} from "@/lib/page-status";
import { PAGE_STATUS_LABELS } from "@/lib/constants";
import {
  initialLoveConfig,
  isGeneratedTemplateCode,
  isSupportedTemplate,
  referencedAssetIds,
  validatePageConfig,
  type GeneratedTemplateCode,
} from "@/lib/validators/page-config.schema";
import type { AuthContext } from "@/server/auth/guard";
import { prisma } from "@/server/db";
import type { Prisma } from "@/server/db";
import {
  autoOrderStatusAfterPagePublished,
  buildStatusPatch,
} from "@/server/domain/order-status";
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
      orderId: true,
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
    },
  });

  if (!row) throw Errors.notFound("网页不存在或已删除");

  // 页面素材 = 商家为该网页上传的素材 + 客户通过资料收集上传到同一订单的照片
  const assets = await prisma.asset.findMany({
    where: {
      deletedAt: null,
      OR: [{ pageId: row.id }, { orderId: row.orderId, pageId: null }],
    },
    select: {
      id: true,
      kind: true,
      objectKey: true,
      mimeType: true,
      sizeBytes: true,
      width: true,
      height: true,
      altText: true,
      sortOrder: true,
      createdAt: true,
    },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return {
    ...mapPageListItem(row),
    config: row.config,
    configVersion: row.configVersion,
    effectiveFrom: row.effectiveFrom?.toISOString() ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    customer: mapCustomer(row.customer),
    assets: assets.map(mapAsset),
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

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      customerId: true,
      status: true,
      templateCode: true,
      formKey: true,
      anniversaryUnit: true,
      anniversaryValue: true,
      page: { select: { id: true } },
      materialCollection: {
        select: { formKey: true, submittedAt: true, data: true },
      },
      assets: {
        where: { pageId: null, kind: "IMAGE", deletedAt: null },
        select: { id: true, width: true, height: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });
  if (!order) throw Errors.validation([{ path: "orderId", message: "订单不存在" }]);
  if (order.page) throw Errors.conflict("该订单已创建网页，一个订单只能生成一个网页");
  if (order.status === "CANCELLED") throw Errors.invalidTransition("已取消的订单不能创建网页");

  const templateCode = input.templateCode ?? order.templateCode ?? undefined;
  if (!templateCode) {
    throw Errors.validation([{ path: "templateCode", message: "请先为订单选择网页模板" }]);
  }
  if (order.templateCode && input.templateCode && input.templateCode !== order.templateCode) {
    throw Errors.validation([
      { path: "templateCode", message: "创建网页需使用订单已选择的网页模板" },
    ]);
  }
  if (!isSupportedTemplate(templateCode)) {
    throw Errors.validation([{ path: "templateCode", message: "该模板暂不支持创建网页" }]);
  }

  const orderTemplate = getWebTemplateOption(templateCode);
  if (orderTemplate && !orderTemplate.supportsPageCreation) {
    throw Errors.validation(
      [{ path: "orderId", message: "该订单的网页模板暂不支持在后台创建网页" }],
      `该订单选择的模板「${orderTemplate.name}」暂未接入后台网页配置编辑器`,
    );
  }

  const generated = isGeneratedTemplateCode(templateCode);
  const orderFormKey = order.formKey ?? orderTemplate?.formKey ?? null;
  const anniversaryTarget = anniversaryTargetForOrder(
    orderFormKey,
    order.anniversaryUnit,
    order.anniversaryValue,
  );
  let materialData: MaterialSubmissionData | null = null;
  const generatorPhotos: GeneratorPhoto[] = order.assets.map((asset) => ({
    id: asset.id,
    width: asset.width,
    height: asset.height,
  }));

  if (generated) {
    const collection = order.materialCollection;
    if (!collection?.submittedAt || !collection.data) {
      throw Errors.validation(
        [{ path: "orderId", message: "客户尚未提交资料，暂时不能自动生成网页" }],
        "请先把资料收集链接发给客户，客户提交资料后再创建网页",
      );
    }
    const formKey =
      order.formKey ?? orderTemplate?.formKey ?? resolveMaterialFormKey(collection.formKey);
    const parsed = parseStoredMaterialSubmission(
      isMaterialFormKey(formKey) ? formKey : "LOVE",
      collection.data,
    );
    if (!parsed) {
      throw Errors.validation(
        [{ path: "orderId", message: "客户资料格式异常，请打开订单详情核对后重试" }],
        "客户资料格式异常，无法自动生成网页配置",
      );
    }
    materialData = parsed;
  } else {
    if (!input.partnerA || !input.partnerB || !input.startDate) {
      throw Errors.validation(
        [{ path: "partnerA", message: "请填写第一位称呼、第二位称呼与起始日期" }],
        "旧版模板需要填写双方称呼与起始日期",
      );
    }
  }

  const template = await prisma.template.findUnique({
    where: { code: templateCode },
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

  const expireAt = computeExpireAt(input);
  const now = new Date();
  const effectiveFrom = input.effectiveFrom
    ? startOfDayInZone(parseDateOnly(input.effectiveFrom))
    : now;
  if (effectiveFrom.getTime() >= expireAt.getTime()) {
    throw Errors.validation([{ path: "effectiveFrom", message: "生效日期必须早于到期时间" }]);
  }

  const title = input.title?.trim() || (materialData ? defaultGeneratedPageTitle(materialData) : "专属网页");

  for (let attempt = 0; attempt < SLUG_RETRY; attempt += 1) {
    const slug = generateSlug();
    let config: unknown;
    if (generated && materialData) {
      config = buildGeneratedTemplateConfig({
        templateCode: templateCode as GeneratedTemplateCode,
        slug,
        data: materialData,
        photos: generatorPhotos,
        anniversaryTarget,
      });
      const checked = validatePageConfig(templateCode, config);
      if (!checked.success) {
        throw Errors.internal(`自动生成的页面配置未通过校验：${checked.message}`);
      }
      config = checked.data;
    } else {
      config = initialLoveConfig(input.partnerA!, input.partnerB!, input.startDate!);
    }

    try {
      const page = await prisma.$transaction(async (tx) => {
        const created = await tx.customPage.create({
          data: {
            slug,
            title,
            orderId: order.id,
            customerId: order.customerId,
            templateId: template.id,
            templateVersionId: version.id,
            configVersion: 1,
            config: config as Prisma.InputJsonValue,
            status: "DRAFT",
            effectiveFrom,
            expireAt,
            createdById: context.admin.id,
          },
          select: { id: true },
        });

        const nextFormKey = orderTemplate?.formKey ?? order.formKey ?? "LOVE";
        if (order.templateCode !== template.code || order.formKey !== nextFormKey) {
          await tx.order.update({
            where: { id: order.id },
            data: { templateCode: template.code, formKey: nextFormKey },
          });
        }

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
              generatedFromMaterial: generated,
              previousOrderTemplateCode: order.templateCode,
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
      orderId: true,
      title: true,
      config: true,
      effectiveFrom: true,
      expireAt: true,
      template: { select: { code: true } },
    },
  });
  if (!page) throw Errors.notFound("网页不存在或已删除");

  const changedFields: string[] = [];
  let nextConfig: unknown | undefined;
  let nextEffectiveFrom: Date | undefined;
  let nextExpireAt: Date | undefined;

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
        where: {
          id: { in: assetIds },
          deletedAt: null,
          OR: [{ pageId: page.id }, { orderId: page.orderId, pageId: null }],
        },
        select: { id: true },
      });
      if (assets.length !== assetIds.length) {
        throw Errors.validation([
          { path: "config", message: "配置引用了无效或不属于该网页的素材" },
        ]);
      }
    }
  }

  if (input.expireAt !== undefined) {
    nextExpireAt = computeExpireAt({ expireAt: input.expireAt });
    if (nextExpireAt.getTime() <= Date.now()) {
      throw Errors.validation([{ path: "expireAt", message: "到期日期必须晚于当前时间" }]);
    }
    if (nextExpireAt.getTime() !== page.expireAt.getTime()) {
      changedFields.push("expireAt");
    }
  }

  if (input.effectiveFrom !== undefined) {
    nextEffectiveFrom = startOfDayInZone(parseDateOnly(input.effectiveFrom));
    const effectiveExpireAt = nextExpireAt ?? page.expireAt;
    if (nextEffectiveFrom.getTime() >= effectiveExpireAt.getTime()) {
      throw Errors.validation([{ path: "effectiveFrom", message: "生效日期必须早于到期时间" }]);
    }
    changedFields.push("effectiveFrom");
  }

  if (nextExpireAt && page.effectiveFrom) {
    const effectiveFrom =
      nextEffectiveFrom ??
      (page.effectiveFrom.getTime() > 0 ? page.effectiveFrom : null);
    if (effectiveFrom && effectiveFrom.getTime() >= nextExpireAt.getTime()) {
      throw Errors.validation([{ path: "expireAt", message: "到期日期必须晚于生效日期" }]);
    }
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
        ...(nextExpireAt !== undefined ? { expireAt: nextExpireAt } : {}),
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

/**
 * 从订单已提交的客户资料重新生成页面配置（保留当前 slug 与标题、有效期、状态）。
 * 适合客户补充/修改资料后，一键刷新页面内容。
 */
export async function regeneratePageFromMaterial(
  context: AuthContext,
  id: string,
  meta: RequestMeta,
): Promise<PageDetail> {
  assertPermission(context.admin.role, "page:write");

  const page = await prisma.customPage.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      slug: true,
      orderId: true,
      template: { select: { code: true } },
      order: {
        select: {
          formKey: true,
          templateCode: true,
          anniversaryUnit: true,
          anniversaryValue: true,
          materialCollection: { select: { formKey: true, submittedAt: true, data: true } },
          assets: {
            where: { pageId: null, kind: "IMAGE", deletedAt: null },
            select: { id: true, width: true, height: true },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          },
        },
      },
    },
  });
  if (!page) throw Errors.notFound("网页不存在或已删除");

  const templateCode = page.template.code;
  if (!isGeneratedTemplateCode(templateCode)) {
    throw Errors.validation([
      { path: "templateCode", message: "该模板不支持从客户资料自动生成，请使用旧版配置编辑器" },
    ]);
  }
  const collection = page.order.materialCollection;
  if (!collection?.submittedAt || !collection.data) {
    throw Errors.validation(
      [{ path: "orderId", message: "客户尚未提交资料，无法重新生成" }],
      "客户尚未提交资料，无法重新生成网页配置",
    );
  }
  const orderTemplate = getWebTemplateOption(templateCode);
  const formKey =
    page.order.formKey ?? orderTemplate?.formKey ?? resolveMaterialFormKey(collection.formKey);
  const parsed = parseStoredMaterialSubmission(
    isMaterialFormKey(formKey) ? formKey : "LOVE",
    collection.data,
  );
  if (!parsed) {
    throw Errors.validation(
      [{ path: "orderId", message: "客户资料格式异常，请打开订单详情核对" }],
      "客户资料格式异常，无法自动生成网页配置",
    );
  }

  const config = buildGeneratedTemplateConfig({
    templateCode,
    slug: page.slug,
    data: parsed,
    photos: page.order.assets.map((asset) => ({
      id: asset.id,
      width: asset.width,
      height: asset.height,
    })),
    anniversaryTarget: anniversaryTargetForOrder(
      formKey,
      page.order.anniversaryUnit,
      page.order.anniversaryValue,
    ),
  });
  const checked = validatePageConfig(templateCode, config);
  if (!checked.success) {
    throw Errors.internal(`自动生成的页面配置未通过校验：${checked.message}`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.customPage.update({
      where: { id },
      data: { config: checked.data as Prisma.InputJsonValue, configVersion: 1 },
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
        metadata: { changedFields: "config", regeneratedFromMaterial: true },
      },
      tx,
    );
  });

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
      order: {
        select: {
          id: true,
          status: true,
          confirmedAt: true,
          deliveredAt: true,
          completedAt: true,
          cancelledAt: true,
        },
      },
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

    // 自动流转：网页首次发布后，待处理 / 制作中订单进入待交付
    if (input.action === "publish") {
      const autoStatus = autoOrderStatusAfterPagePublished(page.order.status);
      if (autoStatus) {
        const statusPatch = buildStatusPatch(autoStatus, now, page.order);
        const transitioned = await tx.order.updateMany({
          where: { id: page.order.id, status: page.order.status },
          data: statusPatch,
        });
        if (transitioned.count > 0) {
          await writeAudit(
            {
              actorId: context.admin.id,
              actorName: context.admin.username,
              action: AUDIT_ACTIONS.ORDER_STATUS_CHANGED,
              targetType: "ORDER",
              targetId: page.order.id,
              ip: meta.ip,
              userAgent: meta.userAgent,
              metadata: {
                from: page.order.status,
                to: autoStatus,
                auto: true,
                reason: "网页已发布",
                pageId: id,
              },
            },
            tx,
          );
        }
      }
    }
  });

  return getPageDetail(id);
}
