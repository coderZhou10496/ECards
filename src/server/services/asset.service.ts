import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { AssetKind } from "@/server/db/generated/enums";
import { decideAssetDelivery } from "@/lib/asset-delivery";
import { referencedAssetIds } from "@/lib/validators/page-config.schema";
import { serverEnv } from "@/lib/env";
import type { AuthContext } from "@/server/auth/guard";
import { prisma } from "@/server/db";
import { mapAsset } from "@/server/mappers/business";
import { assertPermission } from "@/server/policies/roles";
import { AUDIT_ACTIONS, writeAudit } from "@/server/services/audit.service";
import { readLocalObject, storage, storageBucket } from "@/server/storage";
import { sniffFileType } from "@/server/storage/validate";
import { Errors } from "@/server/utils/errors";
import type { RequestMeta } from "@/server/utils/request";
import type { AssetDto } from "@/types/api";

/** 素材下发方式：签名 URL 直读，或服务端代理读流 */
export type AssetDelivery =
  | { mode: "stream"; body: Buffer; mimeType: string }
  | { mode: "redirect"; url: string; mimeType: string };

const assetSelect = {
  id: true,
  kind: true,
  mimeType: true,
  sizeBytes: true,
  width: true,
  height: true,
  altText: true,
  sortOrder: true,
  createdAt: true,
} as const;

export type UploadAssetInput = {
  kind: AssetKind;
  pageId?: string;
  customerId?: string;
  altText?: string;
};

function buildObjectKey(extension: string): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  // 随机对象 Key，不含客户姓名/手机号等个人信息
  return `objects/${year}/${month}/${randomBytes(16).toString("hex")}.${extension}`;
}

/**
 * 上传素材（本地存储驱动；阶段 6 切换 OSS 时只需替换 storage 实现）。
 * 安全要点：文件头嗅探真实类型、大小按环境变量限制、对象 Key 随机、
 *          素材与网页/客户绑定，读取必须经过鉴权代理。
 */
export async function uploadAsset(
  context: AuthContext,
  file: File,
  input: UploadAssetInput,
  meta: RequestMeta,
): Promise<AssetDto> {
  assertPermission(context.admin.role, "asset:write");

  if (!file || typeof file.arrayBuffer !== "function") {
    throw Errors.validation([{ path: "file", message: "请选择要上传的文件" }]);
  }

  const env = serverEnv();
  const maxBytes =
    (input.kind === "IMAGE" ? env.MAX_IMAGE_SIZE_MB : env.MAX_AUDIO_SIZE_MB) * 1024 * 1024;
  if (file.size > maxBytes) {
    throw Errors.payloadTooLarge(`文件超出大小限制（最大 ${maxBytes / 1024 / 1024}MB）`);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const sniffed = sniffFileType(buffer);
  if (!sniffed) throw Errors.unsupportedMediaType("文件内容不是受支持的图片或音频格式");
  if (sniffed.kind !== input.kind) {
    throw Errors.unsupportedMediaType("文件类型与所选素材类型不一致");
  }

  let pageId: string | null = null;
  let customerId = input.customerId ?? null;

  if (input.pageId) {
    const page = await prisma.customPage.findFirst({
      where: { id: input.pageId, deletedAt: null },
      select: { id: true, customerId: true },
    });
    if (!page) throw Errors.validation([{ path: "pageId", message: "网页不存在或已删除" }]);
    pageId = page.id;
    customerId = page.customerId;
  }

  if (!pageId && !customerId) {
    throw Errors.validation([{ path: "pageId", message: "必须指定所属网页或客户" }]);
  }

  const key = buildObjectKey(sniffed.extension);
  const driver = await storage();
  await driver.put({ key, body: buffer, contentType: sniffed.mimeType });

  try {
    const asset = await prisma.$transaction(async (tx) => {
      const created = await tx.asset.create({
        data: {
          pageId,
          customerId,
          kind: input.kind,
          bucket: storageBucket(),
          objectKey: key,
          mimeType: sniffed.mimeType,
          sizeBytes: buffer.byteLength,
          checksum: createHash("sha256").update(buffer).digest("hex"),
          altText: input.altText ?? null,
          uploadedById: context.admin.id,
        },
        select: assetSelect,
      });

      await writeAudit(
        {
          actorId: context.admin.id,
          actorName: context.admin.username,
          action: AUDIT_ACTIONS.ASSET_UPLOADED,
          targetType: "ASSET",
          targetId: created.id,
          ip: meta.ip,
          userAgent: meta.userAgent,
          metadata: {
            kind: created.kind,
            sizeBytes: created.sizeBytes,
            ...(pageId ? { pageId } : {}),
          },
        },
        tx,
      );

      return created;
    });

    return mapAsset(asset);
  } catch (error) {
    // 数据库写入失败时清理已落盘的文件，避免产生孤儿对象
    await driver.remove(key).catch(() => undefined);
    throw error;
  }
}

export async function listAssets(query: {
  pageId?: string;
  customerId?: string;
  kind?: AssetKind;
}): Promise<AssetDto[]> {
  const rows = await prisma.asset.findMany({
    where: {
      deletedAt: null,
      ...(query.pageId ? { pageId: query.pageId } : {}),
      ...(query.customerId ? { customerId: query.customerId } : {}),
      ...(query.kind ? { kind: query.kind } : {}),
    },
    select: assetSelect,
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(mapAsset);
}

/** 删除素材：被页面配置引用时拒绝，避免页面出现空白图 */
export async function deleteAsset(
  context: AuthContext,
  id: string,
  meta: RequestMeta,
): Promise<{ deleted: true }> {
  assertPermission(context.admin.role, "asset:write");

  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, objectKey: true, pageId: true, kind: true },
  });
  if (!asset) throw Errors.notFound("素材不存在或已删除");

  if (asset.pageId) {
    const page = await prisma.customPage.findUnique({
      where: { id: asset.pageId },
      select: { config: true },
    });
    if (page && referencedAssetIds(page.config).includes(asset.id)) {
      throw Errors.assetInUse("该素材仍被网页引用，请先在页面配置中移除");
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.asset.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.ASSET_DELETED,
        targetType: "ASSET",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { kind: asset.kind },
      },
      tx,
    );
  });

  // 元数据保留软删记录，物理文件删除失败不影响业务（可后续清理任务处理）
  await (await storage()).remove(asset.objectKey).catch(() => undefined);
  return { deleted: true };
}

type AssetForDelivery = { objectKey: string; mimeType: string; bucket: string };

async function loadAssetForDelivery(id: string): Promise<AssetForDelivery> {
  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    select: { objectKey: true, mimeType: true, bucket: true },
  });
  if (!asset) throw Errors.notFound("素材不存在或已删除");
  return asset;
}

/** 尝试生成签名地址；不满足条件或签名失败返回 null，调用方退回代理读取 */
async function trySignedUrl(asset: AssetForDelivery): Promise<string | null> {
  const driver = await storage();
  const decision = decideAssetDelivery({
    driverSupportsSignedUrl: typeof driver.signedUrl === "function",
    assetBucket: asset.bucket,
    currentBucket: storageBucket(),
  });
  if (decision !== "direct" || !driver.signedUrl) return null;

  try {
    return await driver.signedUrl(asset.objectKey, serverEnv().SIGNED_URL_TTL_SECONDS);
  } catch {
    // 密钥失效等异常不阻断展示，退回服务端代理
    return null;
  }
}

/**
 * 解析素材下发方式。
 * - OSS 驱动且元数据 bucket 一致 → 优先签名 URL，由 OSS 直接下发；
 * - 本地驱动，或素材仍是切换前留在本地磁盘的旧对象 → 服务端读流下发。
 */
export async function resolveAssetDelivery(id: string): Promise<AssetDelivery> {
  const asset = await loadAssetForDelivery(id);

  const url = await trySignedUrl(asset);
  if (url) return { mode: "redirect", url, mimeType: asset.mimeType };

  return { mode: "stream", body: await readAssetBody(asset), mimeType: asset.mimeType };
}

/** 读对象内容；旧本地对象在当前驱动里不存在时，回落到本地磁盘 */
async function readAssetBody(asset: AssetForDelivery): Promise<Buffer> {
  try {
    return await (await storage()).get(asset.objectKey);
  } catch (error) {
    if (asset.bucket === "local") {
      try {
        return await readLocalObject(asset.objectKey);
      } catch {
        // 本地也没有，按原错误抛出
      }
    }
    throw error;
  }
}

/** 受控读取：只要字节流（导出、测试等场景） */
export async function readAssetContent(id: string): Promise<{ body: Buffer; mimeType: string }> {
  const asset = await loadAssetForDelivery(id);
  return { body: await readAssetBody(asset), mimeType: asset.mimeType };
}
