import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { listPages } from "@/server/services/page.service";
import { parsePagination } from "@/server/utils/pagination";
import { firstParam, pickEnum, toURLSearchParams, type RawSearchParams } from "@/lib/search-params";
import { PAGE_STATUS_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationNav } from "@/components/ui/pagination-nav";
import {
  cardClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui/styles";
import type { PageStatusKey } from "@/types/api";

export const metadata = { title: "网页管理", robots: { index: false, follow: false } };

const STATUS_VALUES = Object.keys(PAGE_STATUS_LABELS) as PageStatusKey[];

export default async function PagesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageAdmin();

  const raw = await searchParams;
  const q = firstParam(raw, "q")?.slice(0, 64);
  const status = pickEnum(raw, "status", STATUS_VALUES);
  const pagination = parsePagination(toURLSearchParams(raw));
  const result = await listPages({ q, status }, pagination);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-ink font-serif text-xl">网页</h1>
          <p className="text-muted mt-1 text-xs">
            一个订单只对应一个网页；发布与二维码将在阶段 6 开放
          </p>
        </div>
        <Link href="/admin/pages/new" className={primaryButtonClass}>
          <Plus aria-hidden className="h-4 w-4" />
          创建网页
        </Link>
      </header>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search
            aria-hidden
            className="text-muted/60 pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <input
            name="q"
            defaultValue={q ?? ""}
            className={`${inputClass} pl-9`}
            placeholder="搜索标题、slug 或客户"
            aria-label="搜索网页"
          />
        </div>

        <select
          name="status"
          defaultValue={status ?? ""}
          className={`${inputClass} w-auto`}
          aria-label="按状态筛选"
        >
          <option value="">全部状态</option>
          {STATUS_VALUES.map((value) => (
            <option key={value} value={value}>
              {PAGE_STATUS_LABELS[value]}
            </option>
          ))}
        </select>

        <button type="submit" className={primaryButtonClass}>
          筛选
        </button>

        {q || status ? (
          <Link href="/admin/pages" className={secondaryButtonClass}>
            清除
          </Link>
        ) : null}
      </form>

      <div className={cardClass}>
        {result.items.length === 0 ? (
          <EmptyState
            title={q || status ? "没有匹配的网页" : "还没有网页"}
            description={
              q || status
                ? "试试调整关键词或状态筛选。"
                : "网页需要关联订单创建，创建后可逐步完善配置与素材。"
            }
            action={
              !q && !status ? (
                <Link href="/admin/pages/new" className={primaryButtonClass}>
                  创建网页
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>网页</th>
                  <th className={thClass}>客户 / 订单</th>
                  <th className={thClass}>状态</th>
                  <th className={thClass}>到期日</th>
                  <th className={thClass}>更新时间</th>
                  <th className={thClass} aria-label="操作" />
                </tr>
              </thead>
              <tbody>
                {result.items.map((page) => (
                  <tr key={page.id} className="hover:bg-paper-deep/30">
                    <td className={tdClass}>
                      <Link
                        href={`/admin/pages/${page.id}`}
                        className="text-ink font-medium hover:underline"
                      >
                        {page.title}
                      </Link>
                      <p className="text-muted/70 mt-0.5 font-mono text-[10px]">{page.slug}</p>
                    </td>
                    <td className={tdClass}>
                      <Link
                        href={`/admin/customers/${page.customer.id}`}
                        className="hover:underline"
                      >
                        {page.customer.name}
                      </Link>
                      <p className="text-muted/80 mt-0.5 font-mono text-[10px]">
                        {page.order.orderNo}
                      </p>
                    </td>
                    <td className={tdClass}>
                      <StatusBadge kind="page" status={page.status} />
                    </td>
                    <td className={tdClass}>{formatDate(page.expireAt)}</td>
                    <td className={tdClass}>{formatDate(page.updatedAt)}</td>
                    <td className={tdClass}>
                      <Link
                        href={`/admin/pages/${page.id}`}
                        className="text-rose-deep text-xs underline"
                      >
                        编辑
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
        basePath="/admin/pages"
        params={{ q, status }}
        page={result.page}
        totalPages={result.totalPages}
        total={result.total}
      />
    </div>
  );
}
