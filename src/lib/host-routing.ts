/**
 * Host 路由判定（纯函数，便于单测）。
 * 对应《时屿域名体系规范》3.2：生产环境按 Host 白名单分流，本地开发直接放行。
 *
 * 设计要点：
 * - 只有开关打开才启用；关闭时完全等同单域名部署，不影响本地与 MVP 阶段。
 * - 未知 Host 一律 404，避免 Host 头被用来构造后台入口。
 * - 公开域（love）上访问 /admin/* 会被重定向到后台域，防止后台 Cookie 落到公开域。
 */

export type HostRoutingConfig = {
  enabled: boolean;
  siteUrl: string;
  loveUrl: string;
  adminUrl: string;
};

export type HostRoute = { type: "next" } | { type: "not-found" } | { type: "redirect"; to: string };

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function normalizeHost(host: string | null): string {
  if (!host) return "";

  let value = host.trim().toLowerCase();
  // IPv6 字面量：[::1]:3000
  if (value.startsWith("[")) {
    const end = value.indexOf("]");
    return end > 0 ? value.slice(0, end + 1) : value;
  }
  const colon = value.indexOf(":");
  if (colon >= 0) value = value.slice(0, colon);
  return value;
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

/** 主题展示路径：新增生日/圣诞等主题时在此追加，避免分散判断 */
const THEME_ROUTES = ["/love", "/templates", "/collect"] as const;

function isThemePath(pathname: string): boolean {
  return THEME_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

function isLovePath(pathname: string): boolean {
  return (
    isThemePath(pathname) ||
    pathname === "/expired" ||
    pathname === "/unavailable" ||
    pathname === "/not-yet"
  );
}

function isAdminApi(pathname: string): boolean {
  return pathname === "/api/admin" || pathname.startsWith("/api/admin/");
}

function isPublicApi(pathname: string): boolean {
  return pathname === "/api/public" || pathname.startsWith("/api/public/");
}

function isHealthApi(pathname: string): boolean {
  return pathname === "/api/health";
}

const SHARED_PREFIXES = ["/_next", "/favicon", "/robots.txt"];

function startsWithAny(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function resolveHostRoute(input: {
  host: string | null;
  pathname: string;
  search?: string;
  config: HostRoutingConfig;
}): HostRoute {
  const { config, pathname } = input;

  // 开关关闭：单域名 / 本地开发，完全按路径访问
  if (!config.enabled) return { type: "next" };

  const hostname = normalizeHost(input.host);
  if (!hostname) return { type: "not-found" };

  // 本地开发兜底：规范要求 localhost 免配置可用
  if (LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith(".localhost")) {
    return { type: "next" };
  }

  const siteOrigin = originOf(config.siteUrl);
  const loveOrigin = originOf(config.loveUrl);
  const adminOrigin = originOf(config.adminUrl);
  const siteHost = hostnameOf(config.siteUrl);
  const loveHost = hostnameOf(config.loveUrl);
  const adminHost = hostnameOf(config.adminUrl);

  // 域名配置不完整时关闭放行，避免把合法请求全挡在门外
  if (!siteOrigin || !loveOrigin || !adminOrigin || !siteHost || !loveHost || !adminHost) {
    return { type: "not-found" };
  }

  const suffix = `${pathname}${input.search ?? ""}`;
  const apexHost = siteHost.startsWith("www.") ? siteHost.slice(4) : siteHost;

  // 根域名：统一 301 到 www（Nginx 已处理，这里兜底）
  if (hostname === apexHost && hostname !== siteHost) {
    return { type: "redirect", to: `${config.siteUrl}${suffix}` };
  }

  if (hostname === adminHost) {
    // 规范 2.2 第 4 条：后台域根路径直接进仪表盘
    if (pathname === "/") return { type: "redirect", to: `${adminOrigin}/admin/dashboard` };
    // 后台域承载：后台页面、/api/admin/*、预览用的 /love/*、静态资源
    if (isAdminPath(pathname) || isAdminApi(pathname) || isHealthApi(pathname)) {
      return { type: "next" };
    }
    if (isLovePath(pathname) || startsWithAny(pathname, SHARED_PREFIXES)) {
      return { type: "next" };
    }
    return { type: "not-found" };
  }

  if (hostname === loveHost) {
    if (isLovePath(pathname) || isPublicApi(pathname) || isHealthApi(pathname)) {
      return { type: "next" };
    }
    if (isAdminPath(pathname)) {
      // 公开域不承载后台：跳到后台域，避免会话 Cookie 落在 love 域
      return { type: "redirect", to: `${adminOrigin}${suffix}` };
    }
    if (startsWithAny(pathname, SHARED_PREFIXES)) return { type: "next" };
    if (pathname === "/") return { type: "redirect", to: siteOrigin };
    return { type: "not-found" };
  }

  if (hostname === siteHost) {
    if (isAdminPath(pathname) || isAdminApi(pathname)) {
      return { type: "redirect", to: `${adminOrigin}${suffix}` };
    }
    if (isLovePath(pathname)) {
      return { type: "redirect", to: `${loveOrigin}${suffix}` };
    }
    // 官网其余页面（含未来的品牌介绍、案例）
    return { type: "next" };
  }

  // 未知 Host：生产一律拒绝
  return { type: "not-found" };
}
