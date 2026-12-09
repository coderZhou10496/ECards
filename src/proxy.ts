import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/constants";

/**
 * 全局请求拦截（Next.js 16 起 middleware 更名为 proxy，固定 Node.js 运行时）。
 *
 * 这里只做两件事，且都不构成「完整权限控制」：
 * 1) 未携带会话 Cookie 访问 /admin/* → 跳转登录页（体验优化，避免闪现后台骨架）
 * 2) 已登录访问登录页 → 跳转后台首页
 * 真正的会话校验在 layout / Route Handler，权限校验在 service 层。
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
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
  matcher: ["/admin", "/admin/:path*"],
};
