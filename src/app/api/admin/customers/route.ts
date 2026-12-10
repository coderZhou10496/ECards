import { customerCreateSchema, customerQuerySchema } from "@/lib/validators/customer.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { createCustomer, listCustomers } from "@/server/services/customer.service";
import { created, ok, withApi } from "@/server/utils/api-response";
import { parsePagination } from "@/server/utils/pagination";
import { requestMeta } from "@/server/utils/request";
import { readJson, readSearch } from "@/server/utils/validate";

/** GET /api/admin/customers —— 客户分页列表（支持 q 搜索） */
export const GET = withApi(async (request) => {
  await requirePermission("read");

  const query = await readSearch(request, customerQuerySchema);
  const pagination = parsePagination(new URL(request.url).searchParams);

  return ok(await listCustomers(query, pagination));
});

/** POST /api/admin/customers —— 新建客户 */
export const POST = withApi(async (request) => {
  const context = await requirePermission("customer:write");
  await assertCsrf(request);

  const input = await readJson(request, customerCreateSchema);
  const customer = await createCustomer(context, input, requestMeta(request));

  return created({ customer }, "客户已创建");
});
