import Link from "next/link";
import { ArrowLeft, ExternalLink, FileText } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { getOrderDetail } from "@/server/services/order.service";
import { loadOrNotFound } from "@/server/utils/page-errors";
import { OrderEditForm } from "@/features/orders/order-edit-form";
import { OrderStatusPanel } from "@/features/orders/order-status-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { MaterialHint } from "@/components/ui/material-badge";
import { AUDIT_ACTION_LABELS, ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatCents } from "@/lib/money";
import { formatDateTime } from "@/lib/format";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import type { OrderStatusKey } from "@/types/api";

export const metadata = { title: "订单详情", robots: { index: false, follow: false } };

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAdmin();

  const { id } = await params;
  const order = await loadOrNotFound(() => getOrderDetail(id));

  return (
    <div className="space-y-5">
      <header>
        <Link
          href="/admin/orders"
          className="text-muted hover:text-rose-deep inline-flex items-center gap-1 text-xs"
        >
          <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
          返回订单列表
        </Link>

        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-ink font-mono text-lg">{order.orderNo}</h1>
              <StatusBadge kind="order" status={order.status} />
            </div>
            <p className="text-muted mt-1 text-xs">
              {order.title || "未填写标题"} · 创建于 {formatDateTime(order.createdAt)}
            </p>
          </div>

          <div className="text-right">
            <p className="text-ink font-serif text-xl">{formatCents(order.amountCents)}</p>
            <p className="text-muted mt-0.5 text-[11px]">
              {order.packageDays ? `${order.packageDays} 天套餐` : "套餐天数待定"}
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <section className={`${cardClass} p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-ink text-sm font-medium">客户</h2>
              <Link
                href={`/admin/customers/${order.customer.id}`}
                className="text-rose-deep inline-flex items-center gap-1 text-xs underline"
              >
                客户详情
                <ExternalLink aria-hidden className="h-3 w-3" />
              </Link>
            </div>
            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-muted">称呼</dt>
                <dd className="text-ink mt-0.5">{order.customer.name}</dd>
              </div>
              <div>
                <dt className="text-muted">手机号</dt>
                <dd className="text-ink mt-0.5">{order.customer.phone ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">微信号</dt>
                <dd className="text-ink mt-0.5">{order.customer.wechat ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">客户备注</dt>
                <dd className="text-ink mt-0.5 break-words">{order.customer.note ?? "—"}</dd>
              </div>
            </dl>
          </section>

          <section className={`${cardClass} p-5`}>
            <h2 className="text-ink text-sm font-medium">专属网页</h2>
            {order.page ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#fdfbf9] px-4 py-3">
                <div>
                  <p className="text-ink text-xs">
                    网页草稿已创建 · 状态 <StatusBadge kind="page" status={order.page.status} />
                  </p>
                  <p className="text-muted/80 mt-1 font-mono text-[11px]">
                    slug: {order.page.slug}
                  </p>
                  <MaterialHint material={order.material} />
                </div>
                <Link href={`/admin/pages/${order.page.id}`} className={secondaryButtonClass}>
                  编辑网页配置
                </Link>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#fdfbf9] px-4 py-3">
                <p className="text-muted text-xs">
                  该订单还没有网页。一个订单只能生成一个网页，创建后可反复编辑配置。
                </p>
                <Link href={`/admin/pages/new?orderId=${order.id}`} className={primaryButtonClass}>
                  创建网页
                </Link>
              </div>
            )}
          </section>

          <section className={`${cardClass} p-5`}>
            <h2 className="text-ink text-sm font-medium">订单信息</h2>
            <p className="text-muted mt-1 text-[11px]">
              金额、标题与备注可修改，变更会写入操作日志
            </p>
            <div className="mt-4">
              <OrderEditForm
                order={{
                  id: order.id,
                  status: order.status,
                  title: order.title,
                  amountCents: order.amountCents,
                  packageDays: order.packageDays,
                  note: order.note,
                }}
              />
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className={`${cardClass} p-5`}>
            <h2 className="text-ink text-sm font-medium">状态流转</h2>
            <p className="text-muted mt-1 mb-3 text-[11px]">
              仅展示当前状态允许的下一步，非法跳转由服务端拒绝
            </p>
            <OrderStatusPanel
              orderId={order.id}
              current={order.status as OrderStatusKey}
              nextStatuses={order.nextStatuses}
            />
          </section>

          <section className={`${cardClass} p-5`}>
            <h2 className="text-ink flex items-center gap-2 text-sm font-medium">
              <FileText aria-hidden className="h-4 w-4" />
              操作时间线
            </h2>

            {order.history.length === 0 ? (
              <p className="text-muted mt-3 text-xs">暂无操作记录。</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {order.history.map((item) => {
                  const from = typeof item.metadata?.from === "string" ? item.metadata.from : null;
                  const to = typeof item.metadata?.to === "string" ? item.metadata.to : null;
                  const note = typeof item.metadata?.note === "string" ? item.metadata.note : null;

                  return (
                    <li key={item.id} className="border-line border-l-2 pl-3">
                      <p className="text-ink text-xs">
                        {AUDIT_ACTION_LABELS[item.action] ?? item.action}
                        {from && to ? (
                          <span className="text-muted">
                            {" "}
                            {ORDER_STATUS_LABELS[from as OrderStatusKey] ?? from} →{" "}
                            {ORDER_STATUS_LABELS[to as OrderStatusKey] ?? to}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-muted/80 mt-0.5 text-[11px]">
                        {item.actorName ?? "系统"} · {formatDateTime(item.createdAt)}
                      </p>
                      {note ? <p className="text-muted mt-1 text-[11px]">备注：{note}</p> : null}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
