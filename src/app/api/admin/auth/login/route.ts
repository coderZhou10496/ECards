import { loginSchema } from "@/lib/validators/auth.schema";
import { assertSameOrigin, buildCsrfCookie, generateCsrfToken } from "@/server/auth/csrf";
import { buildSessionCookie } from "@/server/auth/session";
import * as authService from "@/server/services/auth.service";
import { ok, withApi } from "@/server/utils/api-response";
import { getClientIp, getUserAgent } from "@/server/utils/request";
import { readJson } from "@/server/utils/validate";

/** POST /api/admin/auth/login —— 账号密码登录，签发会话与 CSRF Cookie */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);

  const input = await readJson(request, loginSchema);
  const result = await authService.login(input, {
    ip: getClientIp(request),
    userAgent: getUserAgent(request),
  });

  const response = ok({ admin: result.admin }, "登录成功");
  response.cookies.set(buildSessionCookie(result.session.token, result.session.expiresAt));
  response.cookies.set(buildCsrfCookie(generateCsrfToken(), result.session.expiresAt));
  return response;
});
