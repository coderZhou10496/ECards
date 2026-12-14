import { NextResponse } from "next/server";
import { resolveAssetDelivery } from "@/server/services/asset.service";
import { loadPublicAsset } from "@/server/services/public-page.service";
import { withApi } from "@/server/utils/api-response";

type Context = { params: Promise<{ slug: string; assetId: string }> };

/**
 * GET /api/public/love/:slug/assets/:assetId —— 客户页面的素材读取。
 * 无会话也可访问，但必须先通过页面访问判定（已发布、未到期），且素材被该页面配置引用。
 * 未通过一律 404，避免用素材 URL 探测草稿或已到期页面。
 * OSS 模式下判定通过后 302 到限时签名地址，图片由 OSS 直接下发，不再占用应用带宽。
 */
export const GET = withApi<Context>(async (_request, context) => {
  const { slug, assetId } = await context.params;
  const asset = await loadPublicAsset(slug, assetId);
  const delivery = await resolveAssetDelivery(asset.id);

  if (delivery.mode === "redirect") {
    return new NextResponse(null, {
      status: 302,
      headers: {
        location: delivery.url,
        // 签名地址本身有时效，禁止缓存这个跳转本身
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
      "cache-control": "public, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
});
