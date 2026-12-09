import "server-only";

/** 写操作的请求上下文（审计日志用） */
export type RequestMeta = { ip: string; userAgent: string };

/** 取客户端 IP：生产由 Nginx 注入 x-forwarded-for，取第一段 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function getUserAgent(request: Request): string {
  return (request.headers.get("user-agent") ?? "").slice(0, 255);
}

/** 一次性取全审计需要的请求上下文 */
export function requestMeta(request: Request): RequestMeta {
  return { ip: getClientIp(request), userAgent: getUserAgent(request) };
}
