import { NextResponse } from "next/server";
import { resourceIdSchema } from "@/lib/validators/common.schema";
import { assertRateLimit } from "@/server/auth/rate-limit";
import { resolveAssetDelivery } from "@/server/services/asset.service";
import {
  deletePublicMaterialPhoto,
  resolvePublicMaterialAsset,
} from "@/server/services/material-collection.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";

type Context = { params: Promise<{ token: string; assetId: string }> };

/**
 * GET /api/public/material/:token/assets/:assetId —— 客户页照片预览/回填。
 * 先校验 token 状态且照片属于该订单；OSS 模式 302 到限时签名地址，否则服务端读流。
 * 响应使用 no-store，避免链接停用/资料确认后仍被浏览器缓存展示。
 */
export const GET = withApi<Context>(async (_request, context) => {
  const { token, assetId } = await context.params;
  const parsedAsset = resourceIdSchema.safeParse(assetId);
  if (!parsedAsset.success) throw Errors.notFound("照片不存在或已删除");

  const { assetId: ownedAssetId } = await resolvePublicMaterialAsset(token, parsedAsset.data);
  const delivery = await resolveAssetDelivery(ownedAssetId);

  if (delivery.mode === "redirect") {
    return new NextResponse(null, {
      status: 302,
      headers: {
        location: delivery.url,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }

  return new NextResponse(new Uint8Array(delivery.body), {
    status: 200,
    headers: {
      "content-type": delivery.mimeType,
      "content-length": String(delivery.body.byteLength),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
});

/** DELETE /api/public/material/:token/assets/:assetId —— 客户删除尚未提交的照片 */
export const DELETE = withApi<Context>(async (request, context) => {
  const { token, assetId } = await context.params;
  const meta = requestMeta(request);
  assertRateLimit(`material-asset-delete:${token.slice(0, 64)}:${meta.ip}`, 60, 10 * 60 * 1000);

  const parsedAsset = resourceIdSchema.safeParse(assetId);
  if (!parsedAsset.success) throw Errors.notFound("照片不存在或已删除");

  const result = await deletePublicMaterialPhoto(token, parsedAsset.data);
  return ok(result, "照片已删除");
});
