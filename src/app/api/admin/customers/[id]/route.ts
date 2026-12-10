import { resourceIdSchema } from "@/lib/validators/common.schema";
import { customerUpdateSchema } from "@/lib/validators/customer.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import {
  deleteCustomer,
  getCustomerDetail,
  updateCustomer,
} from "@/server/services/customer.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

type Context = { params: Promise<{ id: string }> };

async function readId(context: Context): Promise<string> {
  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("客户不存在");
  return parsed.data;
}

/** GET /api/admin/customers/:id —— 客户详情与关联订单 */
export const GET = withApi<Context>(async (_request, context) => {
  await requirePermission("read");
  return ok({ customer: await getCustomerDetail(await readId(context)) });
});

/** PATCH /api/admin/customers/:id —— 编辑客户资料 */
export const PATCH = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("customer:write");
  await assertCsrf(request);

  const id = await readId(context);
  const input = await readJson(request, customerUpdateSchema);
  const customer = await updateCustomer(auth, id, input, requestMeta(request));

  return ok({ customer }, "客户资料已更新");
});

/** DELETE /api/admin/customers/:id —— 删除客户（软删；有订单或网页时拒绝） */
export const DELETE = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("customer:write");
  await assertCsrf(request);

  await deleteCustomer(auth, await readId(context), requestMeta(request));
  return ok({ deleted: true }, "客户已删除");
});
