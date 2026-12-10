import { z } from "zod";
import { resourceIdSchema } from "@/lib/validators/common.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { setTemplateStatus } from "@/server/services/template.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

const statusSchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });

type Context = { params: Promise<{ id: string }> };

/** PATCH /api/admin/templates/:id/status —— 启用/停用模板（仅负责人） */
export const PATCH = withApi<Context>(async (request, context) => {
  const auth = await requirePermission("template:write");
  await assertCsrf(request);

  const { id } = await context.params;
  const parsed = resourceIdSchema.safeParse(id);
  if (!parsed.success) throw Errors.notFound("模板不存在");

  const { status } = await readJson(request, statusSchema);
  const template = await setTemplateStatus(auth, parsed.data, status, requestMeta(request));

  return ok({ template }, status === "ACTIVE" ? "模板已启用" : "模板已停用");
});
