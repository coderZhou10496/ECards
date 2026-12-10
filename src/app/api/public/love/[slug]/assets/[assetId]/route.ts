import { NextResponse } from "next/server";
import { readAssetContent } from "@/server/services/asset.service";
import { loadPublicAsset } from "@/server/services/public-page.service";
import { withApi } from "@/server/utils/api-response";

type Context = { params: Promise<{ slug: string; assetId: string }> };

/**
 * GET /api/public/love/:slug/assets/:assetId —— 客户页面的素材读取。
 * 无会话也可访问，但必须先通过页面访问判定（已发布、未到期），且素材被该页面配置引用。
 * 未通过一律 404，避免用素材 URL 探测草稿或已到期页面。
 */
export const GET = withApi<Context>(async (_request, context) => {
  const { slug, assetId } = await context.params;
  const asset = await loadPublicAsset(slug, assetId);
  const { body } = await readAssetContent(asset.id);

  return new NextResponse(new Uint8Array(body), {
    status: 200,
    headers: {
      "content-type": asset.mimeType,
      "content-length": String(body.byteLength),
      "cache-control": "public, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
});
