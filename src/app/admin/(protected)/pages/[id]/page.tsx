import Link from "next/link";
import { ArrowLeft, ClipboardList, Eye } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { adminUrl } from "@/server/utils/urls";
import { getPageDetail } from "@/server/services/page.service";
import { loadOrNotFound } from "@/server/utils/page-errors";
import { PageConfigForm } from "@/features/pages/page-config-form";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatDateTime } from "@/lib/format";
import { cardClass } from "@/components/ui/styles";

export const metadata = { title: "网页配置", robots: { index: false, follow: false } };

export default async function PageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAdmin();

  const { id } = await params;
  const page = await loadOrNotFound(() => getPageDetail(id));

  return (
    <div className="space-y-5">
      <header>
        <Link
          href="/admin/pages"
          className="text-muted hover:text-rose-deep inline-flex items-center gap-1 text-xs"
        >
          <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
          返回网页列表
        </Link>

        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-ink font-serif text-xl">{page.title}</h1>
              <StatusBadge kind="page" status={page.status} />
            </div>
            <p className="text-muted mt-1 text-xs">
              客户 {page.customer.name} · 模板 {page.template.name}（{page.template.code}） · 到期{" "}
              {formatDate(page.expireAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={adminUrl(`/love/${page.slug}?preview=1`)}
              target="_blank"
              rel="noopener noreferrer"
              className="border-line text-ink-soft inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs"
            >
              <Eye aria-hidden className="h-3.5 w-3.5" />
              预览客户页
            </a>

            <Link
              href={`/admin/orders/${page.order.id}`}
              className="text-rose-deep inline-flex items-center gap-1 text-xs underline"
            >
              <ClipboardList aria-hidden className="h-3.5 w-3.5" />
              订单 {page.order.orderNo}
            </Link>
          </div>
        </div>
      </header>

      <section className={`${cardClass} px-5 py-4`}>
        <dl className="grid gap-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-muted">访问标识（slug）</dt>
            <dd className="text-ink mt-1 font-mono break-all">{page.slug}</dd>
          </div>
          <div>
            <dt className="text-muted">生效时间</dt>
            <dd className="text-ink mt-1">{formatDateTime(page.effectiveFrom)}</dd>
          </div>
          <div>
            <dt className="text-muted">最近更新</dt>
            <dd className="text-ink mt-1">{formatDateTime(page.updatedAt)}</dd>
          </div>
        </dl>

        <p className="mt-3 rounded-xl bg-[#fdf6e8] px-3 py-2 text-[11px] leading-6 text-[#7a5b1f]">
          当前为草稿，客户暂时无法访问；点上方「预览客户页」可查看真实效果（预览仅管理员可见）。
          发布（含下架为草稿、归档）与二维码在阶段 6 实现，到期拦截已按 expireAt 在服务端生效。
        </p>
      </section>

      <PageConfigForm page={page} />
    </div>
  );
}
