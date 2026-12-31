import { NextResponse, type NextRequest } from "next/server";
import { MATERIAL_PREVIEW_COOKIE_NAME } from "@/lib/material-preview";
import { resolveAssetDelivery } from "@/server/services/asset.service";
import { loadMaterialPreviewAsset } from "@/server/services/material-preview.service";
import { withApi } from "@/server/utils/api-response";

type Context = { params: Promise<{ assetId: string }> };

/**
 * GET /api/preview/love/assets/:assetId —— 客户手机端预览的图片读取。
 * 必须持有提交资料后写入的 HttpOnly 预览 Cookie，且素材属于该订单资料照片。
 */
export const GET = withApi<Context>(async (request, context) => {
  const { assetId } = await context.params;
  const token = (request as NextRequest).cookies.get(MATERIAL_PREVIEW_COOKIE_NAME)?.value;
  const asset = await loadMaterialPreviewAsset(token, assetId);
  const delivery = await resolveAssetDelivery(asset.id);

  if (delivery.mode === "redirect") {
    return new NextResponse(null, {
      status: 302,
      headers: {
        location: delivery.url,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }

  return new NextResponse(new Uint8Array(delivery.body), {
    status: 200,
    headers: {
      "content-type": asset.mimeType,
      "content-length": String(delivery.body.byteLength),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
});
