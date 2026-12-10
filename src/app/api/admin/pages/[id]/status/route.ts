import { resourceIdSchema } from "@/lib/validators/common.schema";
import { pageStatusActionSchema } from "@/lib/validators/page.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requireAdmin } from "@/server/auth/guard";
import { transitionPageStatus } from "@/server/services/page.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

type Context = { params: Promise<{ id: string }> };

/**
 * POST /api/admin/pages/:id/status —— 网页发布 / 下架为草稿 / 归档 / 恢复。
 * 这里只校验「已登录」，具体权限按动作在服务端判定（page:publish / page:archive），
 * 避免把两种权限混成一个路由级开关。
 */
export const POST = withApi<Context>(async (request, context) => {
  const auth = await requireAdmin();
  await assertCsrf(request);

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("网页不存在");

  const input = await readJson(request, pageStatusActionSchema);
  const page = await transitionPageStatus(auth, parsed.data, input, requestMeta(request));

  return ok({ page }, "网页状态已更新");
});
