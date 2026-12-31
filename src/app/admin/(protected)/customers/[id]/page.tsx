import Link from "next/link";
import { ArrowLeft, Plus, ReceiptText } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { getCustomerDetail } from "@/server/services/customer.service";
import { loadOrNotFound } from "@/server/utils/page-errors";
import { CustomerForm } from "@/features/customers/customer-form";
import { CustomerDeleteButton } from "@/features/customers/customer-delete-button";
import { CustomerArchiveButton } from "@/features/customers/customer-archive-button";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCents } from "@/lib/money";
import { formatDateTime } from "@/lib/format";
import {
  cardClass,
  primaryButtonClass,
  secondaryButtonClass,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui/styles";

export const metadata = { title: "客户详情", robots: { index: false, follow: false } };

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAdmin();

  const { id } = await params;
  const customer = await loadOrNotFound(() => getCustomerDetail(id));

  return (
    <div className="space-y-5">
      <header>
        <Link
          href="/admin/customers"
          className="text-muted hover:text-rose-deep inline-flex items-center gap-1 text-xs"
        >
          <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
          返回客户列表
        </Link>

        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-ink font-serif text-xl">{customer.name}</h1>
              {customer.archivedAt ? (
                <span className="rounded-full bg-[#f1ece4] px-2 py-0.5 text-[11px] text-[#7a5b1f]">
                  已停用
                </span>
              ) : null}
            </div>
            <p className="text-muted mt-1 text-xs">
              共 {customer.orderCount} 个订单 · 建档于 {formatDateTime(customer.createdAt)}
              {customer.archivedAt ? ` · 停用于 ${formatDateTime(customer.archivedAt)}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/admin/orders/new?customerId=${customer.id}`}
              className={primaryButtonClass}
            >
              <Plus aria-hidden className="h-4 w-4" />
              新建订单
            </Link>
            <Link href="/admin/pages/new" className={secondaryButtonClass}>
              创建网页
            </Link>
            <CustomerArchiveButton
              customerId={customer.id}
              archived={Boolean(customer.archivedAt)}
            />
            <CustomerDeleteButton
              customerId={customer.id}
              name={customer.name}
              orderCount={customer.orderCount}
            />
          </div>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className={cardClass}>
          <div className="border-line flex items-center justify-between border-b px-5 py-3">
            <h2 className="text-ink text-sm font-medium">关联订单</h2>
            <span className="text-muted text-[11px]">按创建时间倒序</span>
          </div>

          {customer.orders.length === 0 ? (
            <EmptyState
              title="还没有订单"
              description="为客户创建订单后，才能生成专属网页。"
              action={
                <Link
                  href={`/admin/orders/new?customerId=${customer.id}`}
                  className={primaryButtonClass}
                >
                  新建订单
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>订单号</th>
                    <th className={thClass}>状态</th>
                    <th className={thClass}>金额</th>
                    <th className={thClass}>网页</th>
                    <th className={thClass}>创建时间</th>
                    <th className={thClass} aria-label="操作" />
                  </tr>
                </thead>
                <tbody>
                  {customer.orders.map((order) => (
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
                        <p className="text-muted/70 mt-0.5 max-w-52 truncate text-[11px]">
                          {order.template ? order.template.name : "模板未选择"}
                        </p>
                      </td>
                      <td className={tdClass}>
                        <StatusBadge kind="order" status={order.status} />
                      </td>
                      <td className={tdClass}>{formatCents(order.amountCents)}</td>
                      <td className={tdClass}>
                        {order.page ? (
                          <Link
                            href={`/admin/pages/${order.page.id}`}
                            className="text-rose-deep text-xs underline"
                          >
                            查看草稿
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
        </section>

        <section className={`${cardClass} p-5`}>
          <h2 className="text-ink flex items-center gap-2 text-sm font-medium">
            <ReceiptText aria-hidden className="h-4 w-4" />
            客户资料
          </h2>
          <p className="text-muted mt-1 text-[11px]">修改后立即生效，会记录到操作日志</p>

          <div className="mt-4">
            <CustomerForm mode="edit" customer={customer} />
          </div>
        </section>
      </div>
    </div>
  );
}
