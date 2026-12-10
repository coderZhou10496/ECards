import { requireAdmin } from "@/server/auth/guard";
import { toCurrentAdmin } from "@/server/mappers/admin";
import { ok, withApi } from "@/server/utils/api-response";

/** GET /api/admin/auth/me —— 当前登录管理员（初始密码未改时同样返回，前端据此跳转改密页） */
export const GET = withApi(async () => {
  const context = await requireAdmin({ allowMustChangePassword: true });
  return ok({ admin: toCurrentAdmin(context.admin) });
});
