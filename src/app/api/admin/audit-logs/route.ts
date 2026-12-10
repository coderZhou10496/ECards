import { auditLogQuerySchema } from "@/lib/validators/page.schema";
import { requirePermission } from "@/server/auth/guard";
import { listAuditLogs } from "@/server/services/audit.service";
import { ok, withApi } from "@/server/utils/api-response";
import { parsePagination } from "@/server/utils/pagination";
import { readSearch } from "@/server/utils/validate";

/** GET /api/admin/audit-logs —— 操作日志分页查询（只读） */
export const GET = withApi(async (request) => {
  await requirePermission("read");

  const query = await readSearch(request, auditLogQuerySchema);
  const pagination = parsePagination(new URL(request.url).searchParams);

  return ok(await listAuditLogs(query, pagination));
});
