import { resourceIdSchema } from "@/lib/validators/common.schema";
import { materialStatusActionSchema } from "@/lib/validators/material.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { updateMaterialCollectionStatus } from "@/server/services/material-collection.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

type Context = { params: Promise<{ id: string }> };

/** PATCH /api/admin/orders/:id/material —— 确认客户资料（锁定修改）或重新开放修改 */
export const PATCH = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("order:write");
  await assertCsrf(request);

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("订单不存在");

  const input = await readJson(request, materialStatusActionSchema);
  const collection = await updateMaterialCollectionStatus(
    auth,
    parsed.data,
    input.action,
    requestMeta(request),
  );

  return ok(
    { collection },
    input.action === "confirm" ? "资料已确认，客户将无法再修改" : "已重新开放客户修改",
  );
});
