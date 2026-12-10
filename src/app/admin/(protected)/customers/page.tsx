import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { listCustomers } from "@/server/services/customer.service";
import { parsePagination } from "@/server/utils/pagination";
import { firstParam, toURLSearchParams, type RawSearchParams } from "@/lib/search-params";
import { formatDateTime } from "@/lib/format";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationNav } from "@/components/ui/pagination-nav";
import {
  cardClass,
  inputClass,
  primaryButtonClass,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui/styles";

export const metadata = { title: "客户管理", robots: { index: false, follow: false } };

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageAdmin();

  const raw = await searchParams;
  const q = firstParam(raw, "q")?.slice(0, 64);
  const includeArchived = firstParam(raw, "archived") === "1";
  const pagination = parsePagination(toURLSearchParams(raw));
  const result = await listCustomers({ q, includeArchived }, pagination);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-ink font-serif text-xl">客户</h1>
          <p className="text-muted mt-1 text-xs">客户资料与关联订单的唯一入口</p>
        </div>
        <Link href="/admin/customers/new" className={primaryButtonClass}>
          <Plus aria-hidden className="h-4 w-4" />
          新建客户
        </Link>
      </header>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search
            aria-hidden
            className="text-muted/60 pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <input
            name="q"
            defaultValue={q ?? ""}
            className={`${inputClass} pl-9`}
            placeholder="搜索称呼、手机号或微信号"
            aria-label="搜索客户"
          />
        </div>
        <button type="submit" className={primaryButtonClass}>
          搜索
        </button>
        <input type="hidden" name="archived" value={includeArchived ? "1" : "0"} />
        <Link
          href={
            includeArchived
              ? `/admin/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`
              : `/admin/customers?archived=1${q ? `&q=${encodeURIComponent(q)}` : ""}`
          }
          className="border-line text-ink-soft rounded-full border px-3 py-1.5 text-xs"
        >
          {includeArchived ? "只看在服务" : "显示已停用"}
        </Link>
        {q ? (
          <Link href="/admin/customers" className="text-muted text-xs underline">
            清除
          </Link>
        ) : null}
      </form>

      <div className={cardClass}>
        {result.items.length === 0 ? (
          <EmptyState
            title={q ? "没有匹配的客户" : "还没有客户"}
            description={
              q ? "换个关键词试试，或清除搜索条件。" : "先从新建客户开始，再为客户创建订单。"
            }
            action={
              !q ? (
                <Link href="/admin/customers/new" className={primaryButtonClass}>
                  新建客户
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>客户</th>
                  <th className={thClass}>联系方式</th>
                  <th className={thClass}>订单数</th>
                  <th className={thClass}>最近订单</th>
                  <th className={thClass}>创建时间</th>
                  <th className={thClass} aria-label="操作" />
                </tr>
              </thead>
              <tbody>
                {result.items.map((customer) => (
                  <tr
                    key={customer.id}
                    className={`hover:bg-paper-deep/30 ${customer.archivedAt ? "opacity-60" : ""}`}
                  >
                    <td className={tdClass}>
                      <Link
                        href={`/admin/customers/${customer.id}`}
                        className="text-ink font-medium hover:underline"
                      >
                        {customer.name}
                      </Link>
                      {customer.archivedAt ? (
                        <span className="ml-2 rounded-full bg-[#f1ece4] px-2 py-0.5 text-[10px] text-[#7a5b1f]">
                          已停用
                        </span>
                      ) : null}
                      {customer.note ? (
                        <p className="text-muted/80 mt-0.5 max-w-56 truncate text-[11px]">
                          {customer.note}
                        </p>
                      ) : null}
                    </td>
                    <td className={tdClass}>
                      <span className="block">{customer.phone ?? "—"}</span>
                      {customer.wechat ? (
                        <span className="text-muted/80 text-[11px]">微信 {customer.wechat}</span>
                      ) : null}
                    </td>
                    <td className={tdClass}>{customer.orderCount}</td>
                    <td className={tdClass}>{formatDateTime(customer.lastOrderAt)}</td>
                    <td className={tdClass}>{formatDateTime(customer.createdAt)}</td>
                    <td className={tdClass}>
                      <Link
                        href={`/admin/customers/${customer.id}`}
                        className="text-rose-deep text-xs underline"
                      >
                        查看
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PaginationNav
        basePath="/admin/customers"
        params={{ q, archived: includeArchived ? "1" : undefined }}
        page={result.page}
        totalPages={result.totalPages}
        total={result.total}
      />
    </div>
  );
}
