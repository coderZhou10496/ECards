import { requirePermission } from "@/server/auth/guard";
import { listTemplates } from "@/server/services/template.service";
import { ok, withApi } from "@/server/utils/api-response";

/** GET /api/admin/templates —— 模板列表（含版本与引用页面数） */
export const GET = withApi(async () => {
  await requirePermission("read");
  return ok({ templates: await listTemplates() });
});
