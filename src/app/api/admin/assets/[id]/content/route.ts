import { NextResponse } from "next/server";
import { resourceIdSchema } from "@/lib/validators/common.schema";
import { requirePermission } from "@/server/auth/guard";
import { resolveAssetDelivery } from "@/server/services/asset.service";
import { withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";

type Context = { params: Promise<{ id: string }> };

/**
 * GET /api/admin/assets/:id/content —— 受控读取素材内容。
 * 不暴露本地磁盘/OSS 的真实路径：OSS 模式下先校验后台会话，再 302 到限时签名地址。
 */
export const GET = withApi<Context>(async (_request, context) => {
  await requirePermission("read");

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("素材不存在");

  const delivery = await resolveAssetDelivery(parsed.data);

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
      "cache-control": "private, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
});
