import { orderCreateSchema, orderQuerySchema } from "@/lib/validators/order.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { createOrder, listOrders } from "@/server/services/order.service";
import { created, ok, withApi } from "@/server/utils/api-response";
import { readIdempotencyKey } from "@/server/utils/idempotency";
import { parsePagination } from "@/server/utils/pagination";
import { requestMeta } from "@/server/utils/request";
import { readJson, readSearch } from "@/server/utils/validate";

/** GET /api/admin/orders —— 订单分页列表（状态、客户、关键词筛选） */
export const GET = withApi(async (request) => {
  await requirePermission("read");

  const query = await readSearch(request, orderQuerySchema);
  const pagination = parsePagination(new URL(request.url).searchParams);

  return ok(await listOrders(query, pagination));
});

/** POST /api/admin/orders —— 创建订单（支持 Idempotency-Key 防重复提交） */
export const POST = withApi(async (request) => {
  const context = await requirePermission("order:write");
  await assertCsrf(request);

  const idempotencyKey = readIdempotencyKey(request);
  const input = await readJson(request, orderCreateSchema);
  const result = await createOrder(context, input, requestMeta(request), idempotencyKey);

  const message = result.replayed ? "订单已创建（重复提交已忽略）" : "订单已创建";
  return created({ order: result.order }, message);
});
