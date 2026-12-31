import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { listOrders } from "@/server/services/order.service";
import { parsePagination } from "@/server/utils/pagination";
import { firstParam, pickEnum, toURLSearchParams, type RawSearchParams } from "@/lib/search-params";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatCents } from "@/lib/money";
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "@/components/ui/status-badge";
import { MaterialBadge } from "@/components/ui/material-badge";
import { MaterialCollectionBadge } from "@/components/ui/material-collection-badge";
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
import type { OrderStatusKey } from "@/types/api";

export const metadata = { title: "订单管理", robots: { index: false, follow: false } };

const STATUS_VALUES = Object.keys(ORDER_STATUS_LABELS) as OrderStatusKey[];

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageAdmin();

  const raw = await searchParams;
  const q = firstParam(raw, "q")?.slice(0, 64);
  const status = pickEnum(raw, "status", STATUS_VALUES);
  const customerId = firstParam(raw, "customerId");
  const pagination = parsePagination(toURLSearchParams(raw));

  const result = await listOrders({ q, status, customerId }, pagination);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-ink font-serif text-xl">订单</h1>
          <p className="text-muted mt-1 text-xs">
            客户提交资料自动进入制作中，网页发布后自动进入待交付
          </p>
        </div>
        <Link href="/admin/orders/new" className={primaryButtonClass}>
          <Plus aria-hidden className="h-4 w-4" />
          新建订单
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
            placeholder="搜索订单号、标题或客户"
            aria-label="搜索订单"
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
              {ORDER_STATUS_LABELS[value]}
            </option>
          ))}
        </select>

        {customerId ? <input type="hidden" name="customerId" value={customerId} /> : null}

        <button type="submit" className={primaryButtonClass}>
          筛选
        </button>

        {q || status || customerId ? (
          <Link href="/admin/orders" className={secondaryButtonClass}>
            清除
          </Link>
        ) : null}
      </form>

      <div className={cardClass}>
        {result.items.length === 0 ? (
          <EmptyState
            title={q || status ? "没有匹配的订单" : "还没有订单"}
            description={
              q || status ? "试试调整关键词或状态筛选。" : "新建客户后即可为客户创建订单。"
            }
            action={
              !q && !status ? (
                <Link href="/admin/orders/new" className={primaryButtonClass}>
                  新建订单
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>订单号</th>
                  <th className={thClass}>客户</th>
                  <th className={thClass}>模板</th>
                  <th className={thClass}>状态</th>
                  <th className={thClass}>金额</th>
                  <th className={thClass}>素材</th>
                  <th className={thClass}>网页</th>
                  <th className={thClass}>创建时间</th>
                  <th className={thClass} aria-label="操作" />
                </tr>
              </thead>
              <tbody>
                {result.items.map((order) => (
                  <tr key={order.id} className="hover:bg-paper-deep/30">
                    <td className={tdClass}>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="text-ink font-mono text-xs hover:underline"
                      >
                        {order.orderNo}
                      </Link>
                      {order.title ? (
                        <p className="text-muted/80 mt-0.5 max-w-48 truncate text-[11px]">
                          {order.title}
                        </p>
                      ) : null}
                    </td>
                    <td className={tdClass}>
                      <Link
                        href={`/admin/customers/${order.customer.id}`}
                        className="hover:underline"
                      >
                        {order.customer.name}
                      </Link>
                    </td>
                    <td className={tdClass}>
                      {order.template ? (
                        <span className="text-ink-soft text-xs">
                          {order.template.name}
                        </span>
                      ) : (
                        <span className="text-muted/70 text-xs">未选择</span>
                      )}
                    </td>
                    <td className={tdClass}>
                      <StatusBadge kind="order" status={order.status} />
                    </td>
                    <td className={tdClass}>{formatCents(order.amountCents)}</td>
                    <td className={tdClass}>
                      <div className="flex flex-col items-start gap-1.5">
                        <MaterialBadge material={order.material} />
                        {order.materialCollectionState ? (
                          <MaterialCollectionBadge state={order.materialCollectionState} />
                        ) : null}
                      </div>
                    </td>
                    <td className={tdClass}>
                      {order.page ? (
                        <Link
                          href={`/admin/pages/${order.page.id}`}
                          className="text-rose-deep text-xs underline"
                        >
                          查看
                        </Link>
                      ) : (
                        <span className="text-muted/70 text-xs">未创建</span>
                      )}
                    </td>
                    <td className={tdClass}>{formatDateTime(order.createdAt)}</td>
                    <td className={tdClass}>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="text-rose-deep text-xs underline"
                      >
                        详情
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
        basePath="/admin/orders"
        params={{ q, status, customerId }}
        page={result.page}
        totalPages={result.totalPages}
        total={result.total}
      />
    </div>
  );
}
