import { changePasswordSchema } from "@/lib/validators/auth.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requireAdmin } from "@/server/auth/guard";
import * as authService from "@/server/services/auth.service";
import { ok, withApi } from "@/server/utils/api-response";
import { getClientIp, getUserAgent } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

/** POST /api/admin/auth/change-password —— 修改密码，并撤销其它设备上的会话 */
export const POST = withApi(async (request) => {
  const context = await requireAdmin({ allowMustChangePassword: true });
  await assertCsrf(request);

  const input = await readJson(request, changePasswordSchema);
  const result = await authService.changePassword(context, input, {
    ip: getClientIp(request),
    userAgent: getUserAgent(request),
  });

  return ok(result, "密码已更新");
});
