import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { regeneratePageFromMaterial } from "@/server/services/page.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";

type Context = { params: Promise<{ id: string }> };

/** POST /api/admin/pages/:id/regenerate —— 用订单已提交的客户资料重新生成页面配置 */
export const POST = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("page:write");
  await assertCsrf(request);

  const { id } = await context.params;
  if (!id) throw Errors.notFound("网页不存在");

  const page = await regeneratePageFromMaterial(auth, id, requestMeta(request));
  return ok({ page }, "已根据客户资料重新生成网页配置");
});
