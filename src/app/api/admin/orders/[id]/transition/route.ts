import { resourceIdSchema } from "@/lib/validators/common.schema";
import { orderTransitionSchema } from "@/lib/validators/order.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { transitionOrder } from "@/server/services/order.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

type Context = { params: Promise<{ id: string }> };

/** POST /api/admin/orders/:id/transition —— 受控状态流转（服务端状态机校验） */
export const POST = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("order:transition");
  await assertCsrf(request);

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("订单不存在");

  const input = await readJson(request, orderTransitionSchema);
  const order = await transitionOrder(auth, parsed.data, input, requestMeta(request));

  return ok({ order }, "订单状态已更新");
});
