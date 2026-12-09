import "server-only";
import { NextResponse } from "next/server";
import { AppError, Errors, isAppError } from "@/server/utils/errors";
import { logger } from "@/server/utils/logger";

export type ApiSuccess<T> = { success: true; data: T; message: string };
export type ApiFailure = {
  success: false;
  error: { code: string; message: string; details?: unknown; requestId: string };
};

const REQUEST_ID_HEADER = "x-request-id";

export function ok<T>(data: T, message = "操作成功", status = 200): NextResponse<ApiSuccess<T>> {
  return NextResponse.json<ApiSuccess<T>>({ success: true, data, message }, { status });
}

export function created<T>(data: T, message = "创建成功"): NextResponse<ApiSuccess<T>> {
  return ok(data, message, 201);
}

/**
 * 把任意异常转换成统一失败响应。
 * - AppError：按错误码输出，保留面向用户的文案
 * - 未预期异常：记录完整堆栈到服务端日志，对外只返回通用文案（不泄露内部细节）
 */
export function fail(
  error: unknown,
  requestId: string = crypto.randomUUID(),
): NextResponse<ApiFailure> {
  if (isAppError(error)) {
    return NextResponse.json<ApiFailure>(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
          requestId,
        },
      },
      { status: error.status },
    );
  }

  logger.error("未处理的服务端异常", { requestId, error });
  const fallback = Errors.internal();
  return NextResponse.json<ApiFailure>(
    {
      success: false,
      error: { code: fallback.code, message: fallback.message, requestId },
    },
    { status: fallback.status },
  );
}

type RouteHandler<Ctx> = (request: Request, context: Ctx) => Promise<NextResponse> | NextResponse;

/**
 * 路由包装器：统一注入 requestId、捕获异常、记录耗时。
 * route.ts 里只写「解析 → 校验 → 调 service → ok()」，其余交给这里。
 */
export function withApi<Ctx>(handler: RouteHandler<Ctx>): RouteHandler<Ctx> {
  return async (request, context) => {
    const requestId = request.headers.get(REQUEST_ID_HEADER) ?? crypto.randomUUID();
    const startedAt = Date.now();

    try {
      const response = await handler(request, context);
      response.headers.set(REQUEST_ID_HEADER, requestId);
      return response;
    } catch (error) {
      const response = fail(error, requestId);
      response.headers.set(REQUEST_ID_HEADER, requestId);

      const { pathname } = new URL(request.url);
      const level = error instanceof AppError && error.status < 500 ? "warn" : "error";
      logger[level]("API 请求失败", {
        requestId,
        method: request.method,
        pathname,
        status: response.status,
        code: isAppError(error) ? error.code : "INTERNAL_ERROR",
        durationMs: Date.now() - startedAt,
      });
      return response;
    }
  };
}
