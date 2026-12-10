import { z } from "zod";
import { resourceIdSchema } from "@/lib/validators/common.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { setCustomerArchived } from "@/server/services/customer.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

type Context = { params: Promise<{ id: string }> };

const bodySchema = z.object({ archived: z.boolean() });

async function readId(context: Context): Promise<string> {
  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("客户不存在");
  return parsed.data;
}

/** POST /api/admin/customers/:id/archive —— 停用 / 恢复客户（不删除订单与网页） */
export const POST = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("customer:write");
  await assertCsrf(request);

  const { archived } = await readJson(request, bodySchema);
  const customer = await setCustomerArchived(
    auth,
    await readId(context),
    archived,
    requestMeta(request),
  );

  return ok({ customer }, archived ? "客户已停用" : "客户已恢复");
});
