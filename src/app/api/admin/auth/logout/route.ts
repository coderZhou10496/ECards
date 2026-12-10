import { assertCsrf, assertSameOrigin, buildClearedCsrfCookie } from "@/server/auth/csrf";
import { getAuthContext, readSessionToken } from "@/server/auth/guard";
import { buildClearedSessionCookie } from "@/server/auth/session";
import * as authService from "@/server/services/auth.service";
import { ok, withApi } from "@/server/utils/api-response";
import { getClientIp, getUserAgent } from "@/server/utils/request";

/** POST /api/admin/auth/logout —— 撤销当前会话并清除 Cookie（幂等） */
export const POST = withApi(async (request) => {
  const context = await getAuthContext();
  const token = await readSessionToken();

  // 已登录时必须通过 CSRF 校验；已失效的会话允许直接清理 Cookie
  if (context) {
    await assertCsrf(request);
  } else {
    assertSameOrigin(request);
  }

  await authService.logout(token, context, {
    ip: getClientIp(request),
    userAgent: getUserAgent(request),
  });

  const response = ok({ loggedOut: true }, "已退出登录");
  response.cookies.set(buildClearedSessionCookie());
  response.cookies.set(buildClearedCsrfCookie());
  return response;
});
