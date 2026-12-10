"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Globe,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  ReceiptText,
  ScrollText,
  Users,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { CurrentAdmin } from "@/types/api";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "数据概览", icon: LayoutDashboard },
  { href: "/admin/customers", label: "客户", icon: Users },
  { href: "/admin/orders", label: "订单", icon: ReceiptText },
  { href: "/admin/pages", label: "网页", icon: Globe },
  { href: "/admin/templates", label: "模板", icon: LayoutTemplate },
  { href: "/admin/audit-logs", label: "操作日志", icon: ScrollText },
  { href: "/admin/change-password", label: "账号安全", icon: KeyRound },
] as const;

const ROLE_LABEL: Record<CurrentAdmin["role"], string> = {
  OWNER: "负责人",
  OPERATOR: "运营",
  VIEWER: "只读",
};

export function AdminShell({
  admin,
  children,
}: {
  admin: CurrentAdmin;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const displayName = admin.displayName || admin.username;

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);

    try {
      await apiRequest("/api/admin/auth/logout", { method: "POST" });
      router.replace("/admin/login");
      router.refresh();
    } catch (error) {
      setLogoutError(error instanceof ApiError ? error.message : "退出失败，请重试");
      setLoggingOut(false);
    }
  }

  const nav = (
    <nav className="mt-6 flex-1 space-y-1 overflow-y-auto px-3">
      {NAV_ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMenuOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors",
              active
                ? "bg-rose-soft/70 text-rose-deep font-medium"
                : "text-ink-soft hover:bg-paper-deep/60",
            )}
          >
            <Icon aria-hidden className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const accountPanel = (
    <div className="border-line border-t px-4 py-4">
      <p className="text-ink truncate text-sm font-medium">{displayName}</p>
      <p className="text-muted mt-0.5 flex items-center gap-2 text-[11px]">
        <span>@{admin.username}</span>
        <span className="bg-paper-deep rounded-full px-2 py-0.5">{ROLE_LABEL[admin.role]}</span>
      </p>

      {logoutError ? (
        <p role="alert" className="text-rose-deep mt-2 text-[11px]">
          {logoutError}
        </p>
      ) : null}

      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="border-line text-ink-soft hover:border-rose/40 hover:text-rose-deep mt-3 flex w-full items-center justify-center gap-2 rounded-xl border py-2 text-xs transition-colors disabled:opacity-60"
      >
        <LogOut aria-hidden className="h-3.5 w-3.5" />
        {loggingOut ? "退出中…" : "退出登录"}
      </button>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#faf7f4]">
      {/* 桌面侧栏 */}
      <aside className="border-line fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-white md:flex">
        <div className="px-5 pt-6">
          <p className="text-muted text-[10px] tracking-[0.35em]">SHIYU</p>
          <p className="text-ink mt-1 font-serif text-base">时屿 · 商家后台</p>
        </div>
        {nav}
        {accountPanel}
      </aside>

      {/* 移动端顶栏 */}
      <header className="border-line sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-white/90 px-4 backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="打开菜单"
          className="text-ink-soft hover:bg-paper-deep/60 rounded-lg p-2"
        >
          <Menu aria-hidden className="h-5 w-5" />
        </button>
        <span className="text-ink font-serif text-sm">时屿 · 后台</span>
        <span className="text-muted max-w-24 truncate text-xs">{displayName}</span>
      </header>

      {/* 移动端抽屉 */}
      {menuOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="关闭菜单"
            onClick={() => setMenuOpen(false)}
            className="bg-ink/30 absolute inset-0"
          />
          <div className="absolute inset-y-0 left-0 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex items-start justify-between px-5 pt-6">
              <div>
                <p className="text-muted text-[10px] tracking-[0.35em]">SHIYU</p>
                <p className="text-ink mt-1 font-serif text-base">时屿 · 商家后台</p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="关闭菜单"
                className="text-muted hover:bg-paper-deep/60 rounded-lg p-1.5"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            </div>
            {nav}
            {accountPanel}
          </div>
        </div>
      ) : null}

      <main className="md:pl-60">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
          {admin.mustChangePassword ? (
            <div className="border-gold/40 mb-6 rounded-2xl border bg-[#fdf6e8] px-4 py-3 text-xs leading-6 text-[#7a5b1f]">
              当前仍在使用初始密码，业务功能暂不可用。
              <Link href="/admin/change-password" className="ml-1 font-medium underline">
                立即修改密码
              </Link>
            </div>
          ) : null}

          {children}
        </div>
      </main>
    </div>
  );
}
