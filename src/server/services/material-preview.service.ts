import "server-only";
import { isMaterialToken, type MaterialSubmissionData } from "@/lib/material-collection";
import { isMaterialFormKey, resolveMaterialFormKey } from "@/lib/material-forms";
import { parseStoredMaterialSubmission } from "@/lib/validators/material.schema";
import { getWebTemplateOption } from "@/lib/web-templates";
import {
  buildGeneratedTemplateConfig,
  type GeneratorPhoto,
} from "@/lib/generated-template-config";
import { anniversaryTargetForOrder } from "@/lib/anniversary-target";
import {
  isGeneratedTemplateCode,
  validatePageConfig,
  type GeneratedTemplateCode,
} from "@/lib/validators/page-config.schema";
import { prisma } from "@/server/db";
import { Errors } from "@/server/utils/errors";

/** 生成预览配置时使用的临时 slug，仅用于拼出图片地址，随后统一改写到受保护的预览素材接口 */
const PREVIEW_ASSET_SLUG = "materialpreview";
const PUBLIC_ASSET_MARK = `/api/public/love/${PREVIEW_ASSET_SLUG}/assets/`;
const PROTECTED_ASSET_PREFIX = "/api/preview/love/assets/";

export type MaterialPreviewResult =
  | {
      kind: "ok";
      templateCode: GeneratedTemplateCode;
      config: unknown;
      revision: number;
      submittedAt: string;
      formKey: string;
    }
  | { kind: "unavailable"; reason: "no_access" | "not_submitted" | "invalid" };

type PreviewCollection = {
  orderId: string;
  tokenExpiresAt: Date;
  revokedAt: Date | null;
  submittedAt: Date | null;
  revision: number;
  formKey: string;
  data: unknown;
  order: {
    status: string;
    templateCode: string | null;
    formKey: string | null;
    anniversaryUnit: string | null;
    anniversaryValue: number | null;
  };
};

function isPreviewClosed(row: PreviewCollection, now = new Date()): boolean {
  if (row.revokedAt) return true;
  if (row.tokenExpiresAt.getTime() <= now.getTime()) return true;
  if (row.order.status === "CANCELLED" || row.order.status === "COMPLETED") return true;
  return false;
}

function findCollectionByToken(token: string): Promise<PreviewCollection | null> {
  return prisma.materialCollection.findUnique({
    where: { token },
    select: {
      orderId: true,
      tokenExpiresAt: true,
      revokedAt: true,
      submittedAt: true,
      revision: true,
      formKey: true,
      data: true,
      order: {
        select: {
          status: true,
          templateCode: true,
          formKey: true,
          anniversaryUnit: true,
          anniversaryValue: true,
        },
      },
    },
  });
}

function rewritePreviewAssetUrls(value: unknown): unknown {
  if (typeof value === "string") {
    return value.split(PUBLIC_ASSET_MARK).join(PROTECTED_ASSET_PREFIX);
  }
  if (Array.isArray(value)) return value.map((item) => rewritePreviewAssetUrls(item));
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      result[key] = rewritePreviewAssetUrls(item);
    }
    return result;
  }
  return value;
}

/**
 * 读取当前浏览器凭证对应的客户草稿预览。
 * 预览配置按客户最新提交的资料实时生成，不写入 custom_pages，也不影响商家已发布的网页。
 */
export async function loadMaterialPreview(
  token: string | undefined,
): Promise<MaterialPreviewResult> {
  if (!token || !isMaterialToken(token)) return { kind: "unavailable", reason: "no_access" };

  const row = await findCollectionByToken(token);
  if (!row || isPreviewClosed(row)) return { kind: "unavailable", reason: "no_access" };
  if (!row.submittedAt || !row.data) return { kind: "unavailable", reason: "not_submitted" };

  const templateCode = row.order.templateCode;
  const templateOption = getWebTemplateOption(templateCode);
  if (!templateCode || !templateOption || !isGeneratedTemplateCode(templateCode)) {
    return { kind: "unavailable", reason: "invalid" };
  }

  const formKey =
    row.order.formKey ?? templateOption.formKey ?? resolveMaterialFormKey(row.formKey);
  const parsed = parseStoredMaterialSubmission(
    isMaterialFormKey(formKey) ? formKey : "LOVE",
    row.data,
  );
  if (!parsed) return { kind: "unavailable", reason: "invalid" };

  const assets = await prisma.asset.findMany({
    where: {
      orderId: row.orderId,
      pageId: null,
      kind: "IMAGE",
      deletedAt: null,
    },
    select: { id: true, width: true, height: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  const config = buildGeneratedTemplateConfig({
    templateCode,
    slug: PREVIEW_ASSET_SLUG,
    data: parsed as MaterialSubmissionData,
    photos: assets.map((asset) => ({
      id: asset.id,
      width: asset.width,
      height: asset.height,
    })) satisfies GeneratorPhoto[],
    anniversaryTarget: anniversaryTargetForOrder(
      formKey,
      row.order.anniversaryUnit,
      row.order.anniversaryValue,
    ),
  });
  const checked = validatePageConfig(templateCode, config);
  if (!checked.success) return { kind: "unavailable", reason: "invalid" };

  return {
    kind: "ok",
    templateCode,
    config: rewritePreviewAssetUrls(checked.data),
    revision: row.revision,
    submittedAt: row.submittedAt.toISOString(),
    formKey,
  };
}

/** 预览页素材读取：必须持有当前资料提交后的预览 Cookie，且素材属于该订单资料照片 */
export async function loadMaterialPreviewAsset(
  token: string | undefined,
  assetId: string,
): Promise<{ id: string; mimeType: string }> {
  if (!token || !isMaterialToken(token)) throw Errors.notFound("文件不存在");

  const row = await prisma.materialCollection.findUnique({
    where: { token },
    select: {
      orderId: true,
      tokenExpiresAt: true,
      revokedAt: true,
      submittedAt: true,
      order: { select: { status: true } },
    },
  });
  if (
    !row ||
    !row.submittedAt ||
    row.revokedAt ||
    row.tokenExpiresAt.getTime() <= Date.now() ||
    row.order.status === "CANCELLED" ||
    row.order.status === "COMPLETED"
  ) {
    throw Errors.notFound("文件不存在");
  }

  const asset = await prisma.asset.findFirst({
    where: {
      id: assetId,
      orderId: row.orderId,
      pageId: null,
      kind: "IMAGE",
      deletedAt: null,
    },
    select: { id: true, mimeType: true },
  });
  if (!asset) throw Errors.notFound("文件不存在");
  return asset;
}
