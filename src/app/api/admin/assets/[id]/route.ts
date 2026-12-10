import { resourceIdSchema } from "@/lib/validators/common.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { deleteAsset } from "@/server/services/asset.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";

type Context = { params: Promise<{ id: string }> };

/** DELETE /api/admin/assets/:id —— 删除素材（被页面引用时返回 409） */
export const DELETE = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("asset:write");
  await assertCsrf(request);

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("素材不存在");

  await deleteAsset(auth, parsed.data, requestMeta(request));
  return ok({ deleted: true }, "素材已删除");
});
