import { AdminShell } from "@/components/layout/admin-shell";
import { requirePageAdmin } from "@/server/auth/guard";
import { toCurrentAdmin } from "@/server/mappers/admin";

export const metadata = {
  robots: { index: false, follow: false },
};

/**
 * 后台受保护布局：服务端校验会话后才渲染骨架。
 * 这里放行「初始密码未修改」的账号，否则用户无法进入改密页；
 * 各业务页面会以更严格的 requirePageAdmin() 再次校验。
 */
export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const context = await requirePageAdmin({ allowMustChangePassword: true });

  return <AdminShell admin={toCurrentAdmin(context.admin)}>{children}</AdminShell>;
}
