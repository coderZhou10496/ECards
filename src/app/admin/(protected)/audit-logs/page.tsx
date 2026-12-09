import Link from "next/link";
import { requirePageAdmin } from "@/server/auth/guard";
import { listAuditLogs } from "@/server/services/audit.service";
import { parsePagination } from "@/server/utils/pagination";
import { firstParam, pickEnum, toURLSearchParams, type RawSearchParams } from "@/lib/search-params";
import { AUDIT_ACTION_LABELS, ORDER_STATUS_LABELS, PAGE_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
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

export const metadata = { title: "操作日志", robots: { index: false, follow: false } };

const TARGET_TYPES = ["ORDER", "CUSTOMER", "PAGE", "ASSET", "TEMPLATE", "ADMIN"] as const;
const TARGET_LABELS: Record<string, string> = {
  ORDER: "订单",
  CUSTOMER: "客户",
  PAGE: "网页",
  ASSET: "素材",
  TEMPLATE: "模板",
  ADMIN: "管理员",
};

const ACTION_VALUES = Object.keys(AUDIT_ACTION_LABELS) as string[];

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageAdmin();

  const raw = await searchParams;
  const targetType = pickEnum(raw, "targetType", TARGET_TYPES);
  const action = firstParam(raw, "action");
  const pagination = parsePagination(toURLSearchParams(raw));
  const result = await listAuditLogs({ targetType, action }, pagination);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-ink font-serif text-xl">操作日志</h1>
        <p className="text-muted mt-1 text-xs">
          记录谁在什么时间对哪个资源做了什么；不记录密码、令牌等敏感内容
        </p>
      </header>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <select
          name="targetType"
          defaultValue={targetType ?? ""}
          className={`${inputClass} w-auto`}
          aria-label="按资源类型筛选"
        >
          <option value="">全部资源</option>
          {TARGET_TYPES.map((value) => (
            <option key={value} value={value}>
              {TARGET_LABELS[value]}
            </option>
          ))}
        </select>

        <select
          name="action"
          defaultValue={action ?? ""}
          className={`${inputClass} w-auto`}
          aria-label="按动作筛选"
        >
          <option value="">全部动作</option>
          {ACTION_VALUES.map((value) => (
            <option key={value} value={value}>
              {AUDIT_ACTION_LABELS[value]}
            </option>
          ))}
        </select>

        <button type="submit" className={primaryButtonClass}>
          筛选
        </button>

        {targetType || action ? (
          <Link href="/admin/audit-logs" className={secondaryButtonClass}>
            清除
          </Link>
        ) : null}
      </form>

      <div className={cardClass}>
        {result.items.length === 0 ? (
          <EmptyState title="没有日志记录" description="产生业务操作后，这里会出现对应记录。" />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>时间</th>
                  <th className={thClass}>操作人</th>
                  <th className={thClass}>动作</th>
                  <th className={thClass}>资源</th>
                  <th className={thClass}>结果</th>
                  <th className={thClass}>详情</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((log) => {
                  const from = typeof log.metadata?.from === "string" ? log.metadata.from : null;
                  const to = typeof log.metadata?.to === "string" ? log.metadata.to : null;
                  const metadata =
                    from && to
                      ? `${(ORDER_STATUS_LABELS as Record<string, string>)[from] ?? (PAGE_STATUS_LABELS as Record<string, string>)[from] ?? from} → ${(ORDER_STATUS_LABELS as Record<string, string>)[to] ?? (PAGE_STATUS_LABELS as Record<string, string>)[to] ?? to}`
                      : typeof log.metadata?.changedFields === "string"
                        ? `变更：${log.metadata.changedFields}`
                        : typeof log.metadata?.note === "string"
                          ? log.metadata.note
                          : "—";

                  return (
                    <tr key={log.id} className="hover:bg-paper-deep/30">
                      <td className={tdClass}>{formatDateTime(log.createdAt)}</td>
                      <td className={tdClass}>{log.actorName ?? "系统"}</td>
                      <td className={tdClass}>
                        {AUDIT_ACTION_LABELS[log.action] ?? log.action}
                        <p className="text-muted/60 mt-0.5 font-mono text-[10px]">{log.action}</p>
                      </td>
                      <td className={tdClass}>
                        {TARGET_LABELS[log.targetType] ?? log.targetType}
                        {log.targetId ? (
                          <p className="text-muted/60 mt-0.5 font-mono text-[10px]">
                            {log.targetId}
                          </p>
                        ) : null}
                      </td>
                      <td className={tdClass}>
                        <span
                          className={log.result === "SUCCESS" ? "text-[#2f6b3c]" : "text-[#9b3b3b]"}
                        >
                          {log.result === "SUCCESS" ? "成功" : "失败"}
                        </span>
                      </td>
                      <td className={`${tdClass} max-w-60 break-words`}>{metadata}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PaginationNav
        basePath="/admin/audit-logs"
        params={{ targetType, action }}
        page={result.page}
        totalPages={result.totalPages}
        total={result.total}
      />
    </div>
  );
}
