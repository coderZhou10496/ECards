import { resourceIdSchema } from "@/lib/validators/common.schema";
import { orderUpdateSchema } from "@/lib/validators/order.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { deleteOrder, getOrderDetail, updateOrder } from "@/server/services/order.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

type Context = { params: Promise<{ id: string }> };

async function readId(context: Context): Promise<string> {
  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("订单不存在");
  return parsed.data;
}

/** GET /api/admin/orders/:id —— 订单详情、可用状态与操作时间线 */
export const GET = withApi<Context>(async (_request, context) => {
  await requirePermission("read");
  return ok({ order: await getOrderDetail(await readId(context)) });
});

/** PATCH /api/admin/orders/:id —— 修改标题、金额（分）、套餐天数与备注 */
export const PATCH = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("order:write");
  await assertCsrf(request);

  const id = await readId(context);
  const input = await readJson(request, orderUpdateSchema);
  const order = await updateOrder(auth, id, input, requestMeta(request));

  return ok({ order }, "订单已更新");
});

/** DELETE /api/admin/orders/:id —— 永久删除已取消的订单及其网页、全部关联图片（含 OSS） */
export const DELETE = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("order:write");
  await assertCsrf(request);

  const result = await deleteOrder(auth, await readId(context), requestMeta(request));
  return ok(result, "订单已删除");
});
