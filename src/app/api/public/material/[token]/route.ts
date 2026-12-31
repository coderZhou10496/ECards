import { assertRateLimit } from "@/server/auth/rate-limit";
import { serverEnv } from "@/lib/env";
import {
  MATERIAL_PREVIEW_COOKIE_MAX_AGE_SECONDS,
  MATERIAL_PREVIEW_COOKIE_NAME,
} from "@/lib/material-preview";
import { submitMaterialCollection } from "@/server/services/material-collection.service";
import { ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";

type Context = { params: Promise<{ token: string }> };

/**
 * POST /api/public/material/:token —— 客户免登录提交/更新资料。
 * 无后台会话，也不走后台 CSRF；以高熵 token + 有效期 + 可停用/确认锁定控制访问，并做进程内限流。
 * 请求体先读取为原始 JSON，由服务端按 token 固化的 formKey 校验字段（不信任客户端指定表单类型）。
 */
export const POST = withApi<Context>(async (request, context) => {
  const { token } = await context.params;
  const meta = requestMeta(request);
  assertRateLimit(`material-submit:${token.slice(0, 64)}:${meta.ip}`, 20, 10 * 60 * 1000);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw Errors.validation(undefined, "请求体必须是合法的 JSON");
  }

  const collection = await submitMaterialCollection(token, raw, meta);
  const response = ok({ collection }, "资料已提交，感谢你的用心！");
  const remainingSeconds = Math.floor(
    (new Date(collection.tokenExpiresAt).getTime() - Date.now()) / 1000,
  );
  const maxAge = Math.max(
    60,
    Math.min(MATERIAL_PREVIEW_COOKIE_MAX_AGE_SECONDS, remainingSeconds),
  );
  response.cookies.set({
    name: MATERIAL_PREVIEW_COOKIE_NAME,
    // 高熵资料令牌只写入 HttpOnly Cookie，不暴露在预览地址中，复制预览链接到其他设备无法打开
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: serverEnv().ADMIN_URL.startsWith("https://"),
    path: "/",
    maxAge,
  });
  return response;
});
