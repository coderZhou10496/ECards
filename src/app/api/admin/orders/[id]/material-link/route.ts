import { resourceIdSchema } from "@/lib/validators/common.schema";
import { materialLinkSchema } from "@/lib/validators/material.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import {
  createOrRefreshMaterialLink,
  revokeMaterialLink,
} from "@/server/services/material-collection.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

type Context = { params: Promise<{ id: string }> };

/** POST /api/admin/orders/:id/material-link —— 生成或重新生成客户资料收集链接 */
export const POST = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("order:write");
  await assertCsrf(request);

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("订单不存在");

  const input = await readJson(request, materialLinkSchema);
  const collection = await createOrRefreshMaterialLink(
    auth,
    parsed.data,
    input,
    requestMeta(request),
  );

  return ok({ collection }, "资料收集链接已生成");
});

/** DELETE /api/admin/orders/:id/material-link —— 停用资料收集链接 */
export const DELETE = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("order:write");
  await assertCsrf(request);

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("订单不存在");

  const collection = await revokeMaterialLink(auth, parsed.data, requestMeta(request));
  return ok({ collection }, "资料收集链接已停用");
});
