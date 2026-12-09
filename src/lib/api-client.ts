import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "@/lib/constants";
import type { ApiFailure, ApiSuccess } from "@/types/api";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(params: {
    code: string;
    message: string;
    status: number;
    details?: unknown;
    requestId?: string;
  }) {
    super(params.message);
    this.name = "ApiError";
    this.code = params.code;
    this.status = params.status;
    this.details = params.details;
    this.requestId = params.requestId;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const matched = document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  return matched ? decodeURIComponent(matched.slice(name.length + 1)) : null;
}

type RequestOptions = Omit<RequestInit, "body"> & {
  json?: unknown;
  body?: BodyInit | null;
  timeoutMs?: number;
};

/**
 * 统一请求封装：注入 CSRF 头、超时控制、解包统一响应结构。
 * 组件里不再重复写 fetch + 错误解析。
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { json, timeoutMs = 15_000, headers, ...rest } = options;

  const finalHeaders = new Headers(headers);
  finalHeaders.set("accept", "application/json");
  if (json !== undefined && !finalHeaders.has("content-type")) {
    finalHeaders.set("content-type", "application/json");
  }

  const method = (rest.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    const csrfToken = readCookie(CSRF_COOKIE_NAME);
    if (csrfToken) finalHeaders.set(CSRF_HEADER_NAME, csrfToken);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      headers: finalHeaders,
      credentials: "same-origin",
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "网络异常，请检查网络后重试",
      status: 0,
    });
  }

  const payload = (await response.json().catch(() => null)) as ApiSuccess<T> | ApiFailure | null;

  if (!payload) {
    throw new ApiError({
      code: "INVALID_RESPONSE",
      message: "服务端返回异常，请稍后重试",
      status: response.status,
    });
  }

  if (!payload.success) {
    throw new ApiError({
      code: payload.error.code,
      message: payload.error.message,
      status: response.status,
      details: payload.error.details,
      requestId: payload.error.requestId,
    });
  }

  return payload.data;
}

/** 表单类错误的字段级提示提取 */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  if (!Array.isArray(error.details)) return {};

  const result: Record<string, string> = {};
  for (const item of error.details) {
    if (item && typeof item === "object" && "path" in item && "message" in item) {
      const path = String((item as { path: unknown }).path);
      if (path) result[path] = String((item as { message: unknown }).message);
    }
  }
  return result;
}
