import "server-only";
import type { Prisma } from "@/server/db";
import { prisma } from "@/server/db";
import type { AuthContext } from "@/server/auth/guard";
import {
  canEditMaterial,
  canViewMaterial,
  isMaterialToken,
  MATERIAL_COLLECTION_DEFAULT_DAYS,
  MATERIAL_COLLECTION_MAX_DAYS,
  MATERIAL_TOKEN_LENGTH,
  resolveAdminMaterialState,
  resolvePublicMaterialState,
  type MaterialSubmissionData,
  type MaterialSubmissionPayload,
  type PublicMaterialState,
} from "@/lib/material-collection";
import {
  getMaterialPhotoLimit,
  isMaterialFormKey,
  resolveMaterialFormKey,
  type MaterialFormKey,
} from "@/lib/material-forms";
import {
  autoOrderStatusAfterMaterialSubmitted,
  buildStatusPatch,
} from "@/server/domain/order-status";
import { getWebTemplateOption } from "@/lib/web-templates";
import {
  parseStoredMaterialSubmission,
  validateMaterialSubmission,
} from "@/lib/validators/material.schema";
import { anniversaryDemoConfig } from "@/features/anniversary/anniversary-config";
import { cinematicDemoConfig } from "@/features/cinematic-anniversary/cinematic-config";
import { confessionDemoConfig } from "@/features/confession/confession-config";
import { letterConfessionDemoConfig } from "@/features/letter-confession/letter-config";
import { mapAsset } from "@/server/mappers/business";
import { assertPermission } from "@/server/policies/roles";
import {
  removeStoredObject,
  uploadOrderMaterialImage,
} from "@/server/services/asset.service";
import { AUDIT_ACTIONS, writeAudit } from "@/server/services/audit.service";
import { Errors } from "@/server/utils/errors";
import { logger } from "@/server/utils/logger";
import type { RequestMeta } from "@/server/utils/request";
import { generateSlug } from "@/server/utils/slug";
import { materialCollectionUrl } from "@/server/utils/urls";
import type {
  AssetDto,
  MaterialCollectionDto,
  PublicMaterialCollection,
  PublicMaterialCopyFieldKey,
  PublicMaterialPhoto,
} from "@/types/api";

/**
 * 客户资料收集服务。
 *
 * 关键边界：
 * - 后台接口一律走 AuthContext + assertPermission("order:write")，路由层再校验 CSRF；
 * - 公开接口只认高熵 token，不读后台会话，不信任请求 Host 生成链接；
 * - 客户照片写入 Asset.orderId（pageId 为空、uploadedById 为空），并沿用素材上传的
 *   文件头嗅探 / 5MB 压缩 / 随机对象 Key 规则；
 * - 提交/确认等写操作在事务里同步写审计，但审计不记录 token 与完整隐私内容。
 */

const collectionSelect = {
  id: true,
  orderId: true,
  token: true,
  formKey: true,
  tokenExpiresAt: true,
  revokedAt: true,
  submittedAt: true,
  confirmedAt: true,
  revision: true,
  data: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MaterialCollectionSelect;

const materialAssetSelect = {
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
} satisfies Prisma.AssetSelect;

type CollectionRow = Prisma.MaterialCollectionGetPayload<{ select: typeof collectionSelect }>;

const publicCollectionSelect = {
  ...collectionSelect,
  order: {
    select: {
      orderNo: true,
      title: true,
      status: true,
      confirmedAt: true,
      templateCode: true,
      customer: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.MaterialCollectionSelect;

type PublicCollectionRow = Prisma.MaterialCollectionGetPayload<{
  select: typeof publicCollectionSelect;
}>;

function toSubmissionData(input: MaterialSubmissionPayload): MaterialSubmissionData {
  const data: MaterialSubmissionData = {
    yourName: input.yourName,
    senderName: input.senderName,
    recipientName: input.recipientName,
  };
  if (input.importantDate) data.importantDate = input.importantDate;
  if (input.firstMeetingDate) data.firstMeetingDate = input.firstMeetingDate;
  if (input.story) data.story = input.story;
  if (input.heartbeatMoments) data.heartbeatMoments = input.heartbeatMoments;
  if (input.heartbeatMomentsItems && input.heartbeatMomentsItems.some((item) => item.trim())) {
    data.heartbeatMomentsItems = input.heartbeatMomentsItems
      .slice(0, 6)
      .map((item) => item.trim());
  }
  if (input.feelings) data.feelings = input.feelings;
  if (input.preparation) data.preparation = input.preparation;
  if (input.preparationStories && input.preparationStories.some((item) => item.trim())) {
    data.preparationStories = input.preparationStories
      .slice(0, 3)
      .map((item) => item.trim());
  }
  if (input.message) data.message = input.message;
  if (input.letter) data.letter = input.letter;
  if (input.letterDate) data.letterDate = input.letterDate;
  if (input.timeline && input.timeline.length > 0) {
    data.timeline = input.timeline.map((item) => ({
      ...(item.date ? { date: item.date } : {}),
      title: item.title,
      ...(item.description ? { description: item.description } : {}),
    }));
  }
  if (input.ending) data.ending = input.ending;
  if (input.accentColor) data.accentColor = input.accentColor;
  if (input.musicNote) data.musicNote = input.musicNote;
  if (input.musicKey) {
    data.musicKey = input.musicKey;
    data.musicStyle = input.musicStyle ?? "A";
  }
  if (input.extraNote) data.extraNote = input.extraNote;
  if (input.coverPhotoId) data.coverPhotoId = input.coverPhotoId;
  if (input.photosMeta && input.photosMeta.length > 0) {
    data.photosMeta = input.photosMeta.map((item) => ({
      photoId: item.photoId,
      ...(item.group ? { group: item.group } : {}),
      ...(item.caption ? { caption: item.caption } : {}),
      ...(item.location ? { location: item.location } : {}),
      ...(item.date ? { date: item.date } : {}),
    }));
  }
  return data;
}

/** 读取落库 data 时按链接固化的 formKey 再校验一次，避免历史脏数据造成页面报错 */
function readStoredSubmission(
  formKey: MaterialFormKey,
  value: unknown,
): MaterialSubmissionData | null {
  if (!value) return null;
  const parsed = parseStoredMaterialSubmission(formKey, value);
  return parsed ? toSubmissionData(parsed) : null;
}

/** 落库 payload：去掉 undefined 字段，保证 JSON 字段干净 */
function toStoredPayload(input: MaterialSubmissionPayload): Prisma.InputJsonValue {
  const stored: Record<string, unknown> = {};
  const data = toSubmissionData(input) as Record<string, unknown>;
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) stored[key] = value;
  }
  stored.photoIds = [...input.photoIds];
  return stored as Prisma.InputJsonValue;
}

function publicAssetUrl(token: string, assetId: string): string {
  return `/api/public/material/${token}/assets/${assetId}`;
}

async function loadOrderMaterialAssets(orderId: string): Promise<AssetDto[]> {
  const rows = await prisma.asset.findMany({
    where: {
      orderId,
      pageId: null,
      kind: "IMAGE",
      deletedAt: null,
    },
    select: materialAssetSelect,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(mapAsset);
}

async function buildAdminCollection(row: CollectionRow): Promise<MaterialCollectionDto> {
  const photos = await loadOrderMaterialAssets(row.orderId);
  const formKey = resolveMaterialFormKey(row.formKey);
  return {
    id: row.id,
    url: materialCollectionUrl(row.token),
    formKey,
    state: resolveAdminMaterialState({
      tokenExpiresAt: row.tokenExpiresAt,
      revokedAt: row.revokedAt,
      submittedAt: row.submittedAt,
      confirmedAt: row.confirmedAt,
    }),
    tokenExpiresAt: row.tokenExpiresAt.toISOString(),
    linkExpired: row.tokenExpiresAt.getTime() <= Date.now(),
    revokedAt: row.revokedAt?.toISOString() ?? null,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    revision: row.revision,
    data: readStoredSubmission(formKey, row.data),
    photos,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ----------------------------- 后台：订单维度 -----------------------------

/** 订单详情读取资料收集信息；未生成链接返回 null */
export async function getOrderMaterialCollection(
  orderId: string,
): Promise<MaterialCollectionDto | null> {
  const row = await prisma.materialCollection.findUnique({
    where: { orderId },
    select: collectionSelect,
  });
  if (!row) return null;
  return buildAdminCollection(row);
}

/** 生成或重新生成资料收集链接（旧链接立即失效） */
export async function createOrRefreshMaterialLink(
  context: AuthContext,
  orderId: string,
  input: { expiresInDays?: number },
  meta: RequestMeta,
): Promise<MaterialCollectionDto> {
  assertPermission(context.admin.role, "order:write");

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNo: true, status: true, templateCode: true, formKey: true },
  });
  if (!order) throw Errors.notFound("订单不存在");
  if (order.status === "CANCELLED") {
    throw Errors.invalidTransition("已取消的订单不能生成资料收集链接");
  }

  // 资料表单由订单所选模板的主题决定；历史订单必须先补选模板
  const template = getWebTemplateOption(order.templateCode);
  const orderFormKey: MaterialFormKey | null =
    template?.formKey ?? (isMaterialFormKey(order.formKey) ? order.formKey : null);
  if (!orderFormKey) {
    throw Errors.validation(
      [{ path: "templateCode", message: "请先在订单信息中选择网页模板" }],
      "请先在订单信息中选择网页模板，再生成资料收集链接",
    );
  }

  const existing = await prisma.materialCollection.findUnique({
    where: { orderId },
    select: { id: true, confirmedAt: true },
  });
  if (existing?.confirmedAt) {
    throw Errors.conflict("资料已确认，如确需重新收集，请先点击「重新开放修改」");
  }

  const days = Math.min(
    Math.max(input.expiresInDays ?? MATERIAL_COLLECTION_DEFAULT_DAYS, 1),
    MATERIAL_COLLECTION_MAX_DAYS,
  );
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  let row: CollectionRow | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const token = generateSlug(MATERIAL_TOKEN_LENGTH);
    try {
      row = await prisma.$transaction(async (tx) => {
        const saved = await tx.materialCollection.upsert({
          where: { orderId },
          create: {
            orderId,
            token,
            formKey: orderFormKey,
            tokenExpiresAt: expiresAt,
          },
          update: {
            token,
            formKey: orderFormKey,
            tokenExpiresAt: expiresAt,
            revokedAt: null,
          },
          select: collectionSelect,
        });

        await writeAudit(
          {
            actorId: context.admin.id,
            actorName: context.admin.username,
            action: AUDIT_ACTIONS.ORDER_MATERIAL_LINK_CREATED,
            targetType: "ORDER",
            targetId: orderId,
            ip: meta.ip,
            userAgent: meta.userAgent,
            metadata: {
              orderNo: order.orderNo,
              formKey: orderFormKey,
              expiresAt: expiresAt.toISOString(),
              regenerated: Boolean(existing),
            },
          },
          tx,
        );

        return saved;
      });
      break;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "P2002" && attempt < 2) continue;
      throw error;
    }
  }

  if (!row) throw Errors.conflict("生成资料收集链接失败，请重试");
  return buildAdminCollection(row);
}

/** 停用资料收集链接：客户立即无法打开，已提交资料保留 */
export async function revokeMaterialLink(
  context: AuthContext,
  orderId: string,
  meta: RequestMeta,
): Promise<MaterialCollectionDto> {
  assertPermission(context.admin.role, "order:write");

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNo: true },
  });
  if (!order) throw Errors.notFound("订单不存在");

  const existing = await prisma.materialCollection.findUnique({
    where: { orderId },
    select: { id: true, revokedAt: true },
  });
  if (!existing) throw Errors.notFound("该订单还没有生成资料收集链接");

  if (!existing.revokedAt) {
    await prisma.$transaction(async (tx) => {
      await tx.materialCollection.update({
        where: { orderId },
        data: { revokedAt: new Date() },
      });
      await writeAudit(
        {
          actorId: context.admin.id,
          actorName: context.admin.username,
          action: AUDIT_ACTIONS.ORDER_MATERIAL_LINK_REVOKED,
          targetType: "ORDER",
          targetId: orderId,
          ip: meta.ip,
          userAgent: meta.userAgent,
          metadata: { orderNo: order.orderNo },
        },
        tx,
      );
    });
  }

  const row = await prisma.materialCollection.findUnique({
    where: { orderId },
    select: collectionSelect,
  });
  if (!row) throw Errors.notFound("该订单还没有生成资料收集链接");
  return buildAdminCollection(row);
}

/** 确认资料（锁定客户修改）或重新开放修改 */
export async function updateMaterialCollectionStatus(
  context: AuthContext,
  orderId: string,
  action: "confirm" | "reopen",
  meta: RequestMeta,
): Promise<MaterialCollectionDto> {
  assertPermission(context.admin.role, "order:write");

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNo: true },
  });
  if (!order) throw Errors.notFound("订单不存在");

  const existing = await prisma.materialCollection.findUnique({
    where: { orderId },
    select: { id: true, submittedAt: true, confirmedAt: true, revision: true },
  });
  if (!existing) throw Errors.notFound("该订单还没有生成资料收集链接");

  if (action === "confirm") {
    if (!existing.submittedAt) {
      throw Errors.invalidTransition("客户还没有提交资料，暂时不能确认");
    }
    if (existing.confirmedAt) throw Errors.invalidTransition("资料已经确认过了");

    await prisma.$transaction(async (tx) => {
      await tx.materialCollection.update({
        where: { orderId },
        data: { confirmedAt: new Date() },
      });
      await writeAudit(
        {
          actorId: context.admin.id,
          actorName: context.admin.username,
          action: AUDIT_ACTIONS.ORDER_MATERIAL_CONFIRMED,
          targetType: "ORDER",
          targetId: orderId,
          ip: meta.ip,
          userAgent: meta.userAgent,
          metadata: { orderNo: order.orderNo, revision: existing.revision },
        },
        tx,
      );
    });
  } else {
    if (!existing.confirmedAt) {
      throw Errors.invalidTransition("资料尚未确认，无需重新开放");
    }

    await prisma.$transaction(async (tx) => {
      await tx.materialCollection.update({
        where: { orderId },
        data: { confirmedAt: null },
      });
      await writeAudit(
        {
          actorId: context.admin.id,
          actorName: context.admin.username,
          action: AUDIT_ACTIONS.ORDER_MATERIAL_REOPENED,
          targetType: "ORDER",
          targetId: orderId,
          ip: meta.ip,
          userAgent: meta.userAgent,
          metadata: { orderNo: order.orderNo, revision: existing.revision },
        },
        tx,
      );
    });
  }

  const row = await prisma.materialCollection.findUnique({
    where: { orderId },
    select: collectionSelect,
  });
  if (!row) throw Errors.notFound("该订单还没有生成资料收集链接");
  return buildAdminCollection(row);
}

// ----------------------------- 公开：客户 token 维度 -----------------------------

async function findCollectionByToken(token: string): Promise<PublicCollectionRow | null> {
  if (!isMaterialToken(token)) return null;
  return prisma.materialCollection.findUnique({
    where: { token },
    select: publicCollectionSelect,
  });
}

async function loadPublicPhotos(
  orderId: string,
  token: string,
): Promise<PublicMaterialPhoto[]> {
  const rows = await prisma.asset.findMany({
    where: { orderId, pageId: null, kind: "IMAGE", deletedAt: null },
    select: { id: true, width: true, height: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    url: publicAssetUrl(token, row.id),
    width: row.width,
    height: row.height,
  }));
}

function joinParagraphs(paragraphs: string[]): string {
  return paragraphs
    .map((item) => item.trim())
    .filter(Boolean)
    .join("\n\n");
}

/** 按订单选定的纪念日模板，取出相遇故事、信件正文、结尾祝福的模板默认文案 */
function buildLoveDefaultCopy(
  templateCode: string | null | undefined,
): Partial<Record<PublicMaterialCopyFieldKey, string>> {
  if (templateCode === "love-v5") {
    const copy = cinematicDemoConfig;
    const result: Partial<Record<PublicMaterialCopyFieldKey, string>> = {
      story: joinParagraphs(copy.meeting.defaultBody),
      message: copy.letter.body,
      ending: copy.letter.closing ?? "",
    };
    copy.milestones.items.slice(0, 6).forEach((item, index) => {
      result[`timelineTitle${index}`] = item.title;
      result[`timelineDescription${index}`] = item.description;
    });
    return result;
  }
  const copy = anniversaryDemoConfig;
  const result: Partial<Record<PublicMaterialCopyFieldKey, string>> = {
    story: joinParagraphs(copy.meeting.defaultBody),
    message: copy.letter.body,
    ending: copy.letter.closing,
  };
  copy.dates.items.slice(0, 6).forEach((item, index) => {
    result[`timelineTitle${index}`] = item.title;
    result[`timelineDescription${index}`] = item.description;
  });
  return result;
}

/** 按订单选定的表白模板，取出各资料输入框对应的模板默认文案 */
function buildProposalDefaultCopy(
  templateCode: string | null | undefined,
): Partial<Record<PublicMaterialCopyFieldKey, string>> {
  // 心动瞬间默认文案统一取「电影告白」模板的 6 组文案：
  // 前 3 组沿用模板原文，后 3 组为补充的默认文案；两套表白模板共用。
  const heartbeatDefaults = confessionDemoConfig.copy.moments.items
    .slice(0, 6)
    .map((item) => joinParagraphs(item.paragraphs));
  const heartbeatFields: Partial<Record<PublicMaterialCopyFieldKey, string>> = {
    heartbeatMoments: heartbeatDefaults.filter(Boolean).join("\n\n"),
  };
  heartbeatDefaults.forEach((text, index) => {
    heartbeatFields[`heartbeatMomentsItem${index}`] = text;
  });
  // 告白准备故事也统一取「电影告白」模板的 3 组准备文案，两套表白模板共用
  const preparationDefaults = confessionDemoConfig.copy.preparation.items
    .slice(0, 3)
    .map((item) => joinParagraphs(item.paragraphs));
  const preparationFields: Partial<Record<PublicMaterialCopyFieldKey, string>> = {};
  preparationDefaults.forEach((text, index) => {
    preparationFields[`preparationStory${index}`] = text;
  });

  if (templateCode === "confession-v2") {
    const copy = letterConfessionDemoConfig.copy;
    return {
      story: joinParagraphs(copy.opening.paragraphs),
      ...heartbeatFields,
      ...preparationFields,
      feelings: joinParagraphs(copy.feelings.paragraphs),
      preparation: copy.preparation.intro,
      message: joinParagraphs(copy.confession.core),
      letter: copy.letter.content,
      ending: copy.ending.accepted.closing,
    };
  }
  const copy = confessionDemoConfig.copy;
  return {
    story: joinParagraphs(copy.meeting.paragraphs),
    ...heartbeatFields,
    ...preparationFields,
    feelings: joinParagraphs(copy.feelings.paragraphs),
    preparation: joinParagraphs(copy.preparation.items[0]?.paragraphs ?? []),
    message: copy.confession.core,
    letter: copy.letter.content,
    ending: copy.ending.accepted.closing,
  };
}

/**
 * 客户填写页初始数据。
 * - token 非法或不存在返回 null（页面展示「链接无效」）；
 * - 已停用/已过期只返回状态，不返回任何提交内容或照片；
 * - 可填写/已提交/已确认返回已填写内容与照片，供回填或只读展示。
 */
export async function getPublicMaterialCollection(
  token: string,
): Promise<PublicMaterialCollection | null> {
  const row = await findCollectionByToken(token);
  if (!row) return null;

  const state = resolvePublicMaterialState({
    tokenExpiresAt: row.tokenExpiresAt,
    revokedAt: row.revokedAt,
    submittedAt: row.submittedAt,
    confirmedAt: row.confirmedAt,
    orderStatus: row.order.status,
  });

  const formKey = resolveMaterialFormKey(row.formKey);
  const maxPhotos = getMaterialPhotoLimit(formKey);

  if (state === "ORDER_CLOSED" || state === "EXPIRED" || state === "REVOKED") {
    return {
      state,
      orderStatus: row.order.status,
      formKey,
      defaultCopy: null,
      tokenExpiresAt: row.tokenExpiresAt.toISOString(),
      submittedAt: null,
      revision: row.revision,
      orderTitle: null,
      customerName: null,
      data: null,
      photos: [],
      maxPhotos,
    };
  }

  return {
    state,
    orderStatus: row.order.status,
    formKey,
    defaultCopy:
      formKey === "LOVE"
        ? buildLoveDefaultCopy(row.order.templateCode)
        : buildProposalDefaultCopy(row.order.templateCode),
    tokenExpiresAt: row.tokenExpiresAt.toISOString(),
    submittedAt: row.submittedAt?.toISOString() ?? null,
    revision: row.revision,
    orderTitle: row.order.title,
    customerName: row.order.customer.name,
    data: readStoredSubmission(formKey, row.data),
    photos: await loadPublicPhotos(row.orderId, token),
    maxPhotos,
  };
}

/** 公开写操作的前置校验：链接必须存在、未停用、未过期、未确认 */
async function requireEditableCollection(token: string): Promise<PublicCollectionRow> {
  const row = await findCollectionByToken(token);
  if (!row) throw Errors.notFound("资料收集链接不存在或已失效");

  const state = resolvePublicMaterialState({
    tokenExpiresAt: row.tokenExpiresAt,
    revokedAt: row.revokedAt,
    submittedAt: row.submittedAt,
    confirmedAt: row.confirmedAt,
    orderStatus: row.order.status,
  });

  if (state === "ORDER_CLOSED") {
    const reason = row.order.status === "CANCELLED" ? "订单已取消" : "订单已完成";
    throw Errors.invalidTransition(`${reason}，资料收集已关闭，无法再提交或修改资料`);
  }
  if (state === "REVOKED") {
    throw Errors.pageUnavailable("资料收集链接已停用，请联系商家重新生成");
  }
  if (state === "EXPIRED") {
    throw Errors.pageExpired("资料收集链接已过期，请联系商家重新生成");
  }
  if (state === "CONFIRMED") {
    throw Errors.invalidTransition("资料已确认，无法再修改");
  }
  if (!canEditMaterial(state)) {
    throw Errors.invalidTransition("当前资料收集链接不可修改");
  }
  return row;
}

/** 客户上传一张资料照片 */
export async function uploadPublicMaterialPhoto(
  token: string,
  file: File,
): Promise<PublicMaterialPhoto> {
  const row = await requireEditableCollection(token);

  const count = await prisma.asset.count({
    where: { orderId: row.orderId, pageId: null, kind: "IMAGE", deletedAt: null },
  });
  const maxPhotos = getMaterialPhotoLimit(resolveMaterialFormKey(row.formKey));
  if (count >= maxPhotos) {
    throw Errors.validation([
      { path: "file", message: `最多上传 ${maxPhotos} 张照片，如需更换请先删除旧照片` },
    ]);
  }

  const asset = await uploadOrderMaterialImage(
    {
      id: row.orderId,
      orderNo: row.order.orderNo,
      customerId: row.order.customer.id,
    },
    file,
  );

  return {
    id: asset.id,
    url: publicAssetUrl(token, asset.id),
    width: asset.width,
    height: asset.height,
  };
}

/** 客户删除自己刚上传、尚未提交的照片 */
export async function deletePublicMaterialPhoto(
  token: string,
  assetId: string,
): Promise<{ deleted: true }> {
  const row = await requireEditableCollection(token);

  const asset = await prisma.asset.findFirst({
    where: {
      id: assetId,
      orderId: row.orderId,
      pageId: null,
      kind: "IMAGE",
      deletedAt: null,
    },
    select: { id: true, objectKey: true, bucket: true },
  });
  if (!asset) throw Errors.notFound("照片不存在或已删除");

  await prisma.asset.update({
    where: { id: asset.id },
    data: { deletedAt: new Date() },
  });

  await removeStoredObject(asset.objectKey, asset.bucket);
  return { deleted: true };
}

/**
 * 客户提交资料（可反复修改，每次提交 revision +1）。
 * 事务内：更新资料内容 + 按 photoIds 重排照片 + 软删本次未选中的旧照片 + 写审计；
 * 事务提交后再物理删除未选中照片的存储对象。
 */
export async function submitMaterialCollection(
  token: string,
  rawInput: unknown,
  meta: RequestMeta,
): Promise<PublicMaterialCollection> {
  const row = await requireEditableCollection(token);
  const formKey = resolveMaterialFormKey(row.formKey);
  const validation = validateMaterialSubmission(formKey, rawInput);
  if (!validation.success) {
    const issues = Object.entries(validation.fieldErrors).map(([path, message]) => ({
      path,
      message,
    }));
    throw Errors.validation(issues, validation.message);
  }
  const input = validation.data;
  const orderId = row.orderId;
  const photoIds = input.photoIds;

  if (photoIds.length > 0) {
    const owned = await prisma.asset.findMany({
      where: {
        id: { in: photoIds },
        orderId,
        pageId: null,
        kind: "IMAGE",
        deletedAt: null,
      },
      select: { id: true },
    });
    if (owned.length !== photoIds.length) {
      throw Errors.validation([
        { path: "photoIds", message: "部分照片已失效，请刷新页面后重新上传" },
      ]);
    }
  }

  const removedObjects: { objectKey: string; bucket: string }[] = [];

  await prisma.$transaction(async (tx) => {
    const currentAssets = await tx.asset.findMany({
      where: { orderId, pageId: null, kind: "IMAGE", deletedAt: null },
      select: { id: true, objectKey: true, bucket: true },
    });
    const keptIds = new Set(photoIds);
    const removed = currentAssets.filter((asset) => !keptIds.has(asset.id));
    removedObjects.push(
      ...removed.map((asset) => ({ objectKey: asset.objectKey, bucket: asset.bucket })),
    );

    if (removed.length > 0) {
      await tx.asset.updateMany({
        where: { id: { in: removed.map((asset) => asset.id) } },
        data: { deletedAt: new Date() },
      });
    }

    for (let index = 0; index < photoIds.length; index += 1) {
      await tx.asset.update({
        where: { id: photoIds[index] },
        data: { sortOrder: index },
      });
    }

    const saved = await tx.materialCollection.update({
      where: { id: row.id },
      data: {
        data: toStoredPayload(input),
        submittedAt: new Date(),
        revision: { increment: 1 },
      },
      select: { revision: true },
    });

    await writeAudit(
      {
        actorId: null,
        actorName: `${row.order.customer.name}（客户）`,
        action: AUDIT_ACTIONS.ORDER_MATERIAL_SUBMITTED,
        targetType: "ORDER",
        targetId: orderId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: {
          orderNo: row.order.orderNo,
          formKey,
          revision: saved.revision,
          photoCount: photoIds.length,
        },
      },
      tx,
    );

    // 自动流转：客户首次提交资料后，待处理订单进入制作中
    const autoStatus = autoOrderStatusAfterMaterialSubmitted(row.order.status);
    if (autoStatus) {
      const now = new Date();
      const statusPatch = buildStatusPatch(autoStatus, now, {
        confirmedAt: row.order.confirmedAt,
      });
      const transitioned = await tx.order.updateMany({
        where: { id: orderId, status: row.order.status },
        data: statusPatch,
      });
      if (transitioned.count > 0) {
        await writeAudit(
          {
            actorId: null,
            actorName: "系统自动（客户提交资料）",
            action: AUDIT_ACTIONS.ORDER_STATUS_CHANGED,
            targetType: "ORDER",
            targetId: orderId,
            ip: meta.ip,
            userAgent: meta.userAgent,
            metadata: {
              orderNo: row.order.orderNo,
              from: row.order.status,
              to: autoStatus,
              auto: true,
              reason: "客户提交资料",
            },
          },
          tx,
        );
      }
    }
  });

  // 元数据已提交：物理对象删除失败只记日志，不影响客户提交结果
  for (const object of removedObjects) {
    await removeStoredObject(object.objectKey, object.bucket);
  }

  const refreshed = await getPublicMaterialCollection(token);
  if (!refreshed) throw Errors.internal("资料提交成功但读取失败，请刷新页面查看");
  return refreshed;
}

/** 校验 token 可以查看照片，并确认照片属于该订单；返回 assetId 交给受控下发 */
export async function resolvePublicMaterialAsset(
  token: string,
  assetId: string,
): Promise<{ assetId: string }> {
  const row = await findCollectionByToken(token);
  if (!row) throw Errors.notFound("资料收集链接不存在或已失效");

  const state: PublicMaterialState = resolvePublicMaterialState({
    tokenExpiresAt: row.tokenExpiresAt,
    revokedAt: row.revokedAt,
    submittedAt: row.submittedAt,
    confirmedAt: row.confirmedAt,
    orderStatus: row.order.status,
  });
  if (state === "ORDER_CLOSED") {
    throw Errors.pageUnavailable("订单已取消或已完成，资料收集已关闭");
  }
  if (state === "REVOKED") throw Errors.pageUnavailable("资料收集链接已停用");
  if (state === "EXPIRED") throw Errors.pageExpired("资料收集链接已过期");
  if (!canViewMaterial(state)) throw Errors.pageUnavailable("资料收集链接当前不可用");

  const asset = await prisma.asset.findFirst({
    where: {
      id: assetId,
      orderId: row.orderId,
      pageId: null,
      kind: "IMAGE",
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!asset) throw Errors.notFound("照片不存在或已删除");
  return { assetId: asset.id };
}

/** 供测试/清理场景使用：删除订单下所有资料照片（含对象存储） */
export async function purgeOrderMaterialAssets(orderId: string): Promise<number> {
  const assets = await prisma.asset.findMany({
    where: { orderId, pageId: null, deletedAt: null },
    select: { id: true, objectKey: true, bucket: true },
  });
  if (assets.length === 0) return 0;

  await prisma.asset.updateMany({
    where: { id: { in: assets.map((asset) => asset.id) } },
    data: { deletedAt: new Date() },
  });
  for (const asset of assets) {
    await removeStoredObject(asset.objectKey, asset.bucket);
  }
  logger.info("已清理订单资料照片", { orderId, count: assets.length });
  return assets.length;
}