import Link from "next/link";
import { requirePageAdmin } from "@/server/auth/guard";
import { getSummary } from "@/server/services/dashboard.service";

export const metadata = {
  title: "数据概览",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  // 严格校验：初始密码未修改的账号会被重定向到改密页
  const context = await requirePageAdmin();
  const summary = await getSummary();

  const stats = [
    { label: "订单总数", value: summary.totalOrders, hint: "全部状态订单" },
    { label: "客户数", value: summary.totalCustomers, hint: "未删除客户" },
    { label: "已发布网页", value: summary.publishedPages, hint: "对外可访问中" },
    { label: "7 日内到期", value: summary.expiringIn7Days, hint: "需跟进续费" },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-ink font-serif text-xl">数据概览</h1>
        <p className="text-muted mt-1 text-xs">
          {context.admin.displayName || context.admin.username}，欢迎回来
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="border-line rounded-2xl border bg-white px-4 py-4 shadow-[0_10px_30px_-24px_rgba(34,30,31,0.4)]"
          >
            <p className="text-muted text-xs">{item.label}</p>
            <p className="text-ink mt-2 font-serif text-2xl">{item.value}</p>
            <p className="text-muted/80 mt-1 text-[11px]">{item.hint}</p>
          </div>
        ))}
      </section>

      <section className="border-line rounded-2xl border bg-white p-5">
        <h2 className="text-ink text-sm font-medium">近期关注</h2>

        {summary.expiringIn7Days > 0 ? (
          <p className="mt-3 rounded-xl bg-[#fdf6e8] px-4 py-3 text-xs leading-6 text-[#7a5b1f]">
            有 {summary.expiringIn7Days} 张网页将在 7 天内到期，请及时联系客户续费。
            到期后链接会由服务端拦截并展示到期提示页。
          </p>
        ) : (
          <p className="bg-paper-deep/50 text-muted mt-3 rounded-xl px-4 py-3 text-xs leading-6">
            暂无 7 天内到期的网页。
          </p>
        )}

        <p className="text-muted/80 mt-4 text-[11px] leading-6">
          草稿 {summary.draftPages} 张。客户、订单与网页已接入侧边导航；发布与到期拦截在阶段 6
          开放。
        </p>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Link href="/admin/customers" className="text-rose-deep underline">
            客户管理
          </Link>
          <Link href="/admin/orders" className="text-rose-deep underline">
            订单管理
          </Link>
          <Link href="/admin/pages" className="text-rose-deep underline">
            网页管理
          </Link>
          <Link href="/admin/audit-logs" className="text-rose-deep underline">
            操作日志
          </Link>
        </div>
      </section>
    </div>
  );
}
