import { NextResponse } from "next/server";
import { resourceIdSchema } from "@/lib/validators/common.schema";
import { requirePermission } from "@/server/auth/guard";
import { readAssetContent } from "@/server/services/asset.service";
import { withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";

type Context = { params: Promise<{ id: string }> };

/**
 * GET /api/admin/assets/:id/content —— 受控读取素材内容。
 * 不暴露本地磁盘/OSS 的真实路径，所有访问都必须带后台会话。
 */
export const GET = withApi<Context>(async (_request, context) => {
  await requirePermission("read");

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("素材不存在");

  const { body, mimeType } = await readAssetContent(parsed.data);

  return new NextResponse(new Uint8Array(body), {
    status: 200,
    headers: {
      "content-type": mimeType,
      "content-length": String(body.byteLength),
      "cache-control": "private, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
});
