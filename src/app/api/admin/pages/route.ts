import { pageCreateSchema, pageQuerySchema } from "@/lib/validators/page.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { createPage, listPages } from "@/server/services/page.service";
import { created, ok, withApi } from "@/server/utils/api-response";
import { parsePagination } from "@/server/utils/pagination";
import { requestMeta } from "@/server/utils/request";
import { readJson, readSearch } from "@/server/utils/validate";

/** GET /api/admin/pages —— 网页列表（状态、客户、关键词筛选） */
export const GET = withApi(async (request) => {
  await requirePermission("read");

  const query = await readSearch(request, pageQuerySchema);
  const pagination = parsePagination(new URL(request.url).searchParams);

  return ok(await listPages(query, pagination));
});

/** POST /api/admin/pages —— 为订单创建专属网页草稿（一单只允许一页） */
export const POST = withApi(async (request) => {
  const context = await requirePermission("page:write");
  await assertCsrf(request);

  const input = await readJson(request, pageCreateSchema);
  const page = await createPage(context, input, requestMeta(request));

  return created({ page }, "网页草稿已创建");
});
