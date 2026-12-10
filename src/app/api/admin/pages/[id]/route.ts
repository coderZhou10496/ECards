import { resourceIdSchema } from "@/lib/validators/common.schema";
import { pageUpdateSchema } from "@/lib/validators/page.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { getPageDetail, updatePage } from "@/server/services/page.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

type Context = { params: Promise<{ id: string }> };

async function readId(context: Context): Promise<string> {
  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("网页不存在");
  return parsed.data;
}

/** GET /api/admin/pages/:id —— 网页详情（含配置、素材与关联订单） */
export const GET = withApi<Context>(async (_request, context) => {
  await requirePermission("read");
  return ok({ page: await getPageDetail(await readId(context)) });
});

/** PATCH /api/admin/pages/:id —— 保存标题与页面配置（按模板校验） */
export const PATCH = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("page:write");
  await assertCsrf(request);

  const id = await readId(context);
  const input = await readJson(request, pageUpdateSchema);
  const page = await updatePage(auth, id, input, requestMeta(request));

  return ok({ page }, "网页配置已保存");
});
