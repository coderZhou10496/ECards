import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { resolveHostRoute, type HostRoutingConfig } from "@/lib/host-routing";

/**
 * 全局请求拦截（Next.js 16 起 middleware 更名为 proxy，固定 Node.js 运行时）。
 * 按《时屿域名体系规范》3.2：
 * 1) 多域名开关打开时，先做 Host 白名单分流；未知 Host 直接 404
 * 2) 本地 localhost / 127.0.0.1 始终按路径访问，免 hosts 配置
 * 3) 单域名模式下保持原有后台登录跳转体验
 *
 * 这里只做入口与体验层面的处理，不构成完整权限控制：
 * 真正的会话校验在 layout / Route Handler，权限校验在 service 层。
 */

function hostRoutingConfig(): HostRoutingConfig {
  const fallback = process.env.APP_URL ?? "http://localhost:3000";
  return {
    enabled: process.env.ENABLE_MULTI_DOMAIN === "true",
    siteUrl: process.env.SITE_URL ?? fallback,
    loveUrl: process.env.LOVE_URL ?? fallback,
    adminUrl: process.env.ADMIN_URL ?? fallback,
  };
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const route = resolveHostRoute({
    host: request.headers.get("host"),
    pathname,
    search,
    config: hostRoutingConfig(),
  });

  if (route.type === "not-found") {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  if (route.type === "redirect") {
    return NextResponse.redirect(route.to, 301);
  }

  const hasSessionCookie = request.cookies.has(SESSION_COOKIE_NAME);
  const isLoginPage = pathname === "/admin/login";
  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");

  if (isAdminArea && !isLoginPage && !hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";

    if (pathname !== "/admin") {
      url.searchParams.set("next", `${pathname}${search}`);
    }
    return NextResponse.redirect(url);
  }

  // 已登录访问登录页的跳转由登录页自己判断（需要真实校验会话，不能只看 Cookie 是否存在，
  // 否则「Cookie 过期但仍在浏览器」会造成后台与登录页之间的重定向死循环）
  return NextResponse.next();
}

export const config = {
  // 除静态资源外的所有请求都要过 Host 判定；后台登录跳转在内部按路径再判断
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
