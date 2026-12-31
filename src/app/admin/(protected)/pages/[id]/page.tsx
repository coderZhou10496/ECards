import Link from "next/link";
import { ArrowLeft, ClipboardList, Eye } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { adminUrl } from "@/server/utils/urls";
import { getPageDetail } from "@/server/services/page.service";
import { loadOrNotFound } from "@/server/utils/page-errors";
import { PageConfigForm } from "@/features/pages/page-config-form";
import { TemplatePageConfigForm } from "@/features/pages/template-page-config-form";
import { isGeneratedTemplateCode } from "@/lib/validators/page-config.schema";
import { PageShare } from "@/features/pages/page-share";
import { PageStatusActions } from "@/features/pages/page-status-actions";
import { PageScheduleForm } from "@/features/pages/page-schedule-form";
import { availablePageActions, PAGE_ACTION_PERMISSIONS } from "@/lib/page-status";
import { can } from "@/server/policies/roles";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatDateTime } from "@/lib/format";
import { cardClass } from "@/components/ui/styles";
import { formatDateOnly } from "@/server/utils/datetime";

export const metadata = { title: "网页配置", robots: { index: false, follow: false } };

export default async function PageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePageAdmin();

  const { id } = await params;
  const page = await loadOrNotFound(() => getPageDetail(id));

  // 可执行动作 = 状态机允许 且 当前角色有对应权限
  const actions = availablePageActions(page.status).filter((action) =>
    can(auth.admin.role, PAGE_ACTION_PERMISSIONS[action]),
  );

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
          只有「已发布」且未过期的网页能被客户访问；草稿、归档与到期都由服务端拦截。
          「预览客户页」仅管理员可见，不影响客户看到的状态。
        </p>
      </section>

      <section className={`${cardClass} px-5 py-4`}>
        <h2 className="text-ink mb-3 font-serif text-base">网页状态</h2>
        <PageStatusActions pageId={page.id} current={page.status} actions={actions} />
        <PageScheduleForm
          pageId={page.id}
          effectiveFrom={formatDateOnly(new Date(page.effectiveFrom ?? page.createdAt))}
          expireOn={formatDateOnly(new Date(page.expireAt))}
        />
      </section>

      <PageShare pageId={page.id} slug={page.slug} status={page.status} />

      {isGeneratedTemplateCode(page.template.code) ? (
        <TemplatePageConfigForm page={page} />
      ) : (
        <PageConfigForm page={page} />
      )}
    </div>
  );
}
