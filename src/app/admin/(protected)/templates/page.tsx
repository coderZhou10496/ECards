import { requirePageAdmin } from "@/server/auth/guard";
import { listTemplates } from "@/server/services/template.service";
import { TemplateStatusToggle } from "@/features/templates/template-status-toggle";
import { formatDateTime } from "@/lib/format";
import { EmptyState } from "@/components/ui/empty-state";
import { cardClass, tableClass, tdClass, thClass } from "@/components/ui/styles";

export const metadata = { title: "模板管理", robots: { index: false, follow: false } };

const THEME_LABELS: Record<string, string> = {
  LOVE: "恋爱纪念日",
  BIRTHDAY: "生日",
  CHRISTMAS: "圣诞",
  NEW_YEAR: "新年",
  PROPOSAL: "告白",
  WEDDING: "婚礼",
};

export default async function TemplatesPage() {
  const context = await requirePageAdmin();
  const templates = await listTemplates();
  const canManage = context.admin.role === "OWNER";

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-ink font-serif text-xl">模板</h1>
        <p className="text-muted mt-1 text-xs">
          模板是可复用的公共结构；客户网页绑定具体版本，模板更新不会改变已交付页面
        </p>
      </header>

      {templates.length === 0 ? (
        <div className={cardClass}>
          <EmptyState
            title="还没有模板"
            description="模板由种子数据初始化，请检查 prisma/seed.ts。"
          />
        </div>
      ) : (
        <div className="space-y-4">
          {templates.map((template) => (
            <section key={template.id} className={cardClass}>
              <div className="border-line flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-ink text-sm font-medium">{template.name}</h2>
                    <span className="bg-paper-deep text-ink-soft rounded-full px-2 py-0.5 font-mono text-[10px]">
                      {template.code}
                    </span>
                    <span
                      className={
                        template.status === "ACTIVE"
                          ? "rounded-full bg-[#e9f5ec] px-2 py-0.5 text-[10px] text-[#2f6b3c]"
                          : "rounded-full bg-[#f4eded] px-2 py-0.5 text-[10px] text-[#8a5555]"
                      }
                    >
                      {template.status === "ACTIVE" ? "启用中" : "已停用"}
                    </span>
                  </div>
                  <p className="text-muted mt-1 text-xs">
                    {THEME_LABELS[template.theme] ?? template.theme} · 当前版本 v
                    {template.latestVersion} · 已用于 {template.pageCount} 个网页
                  </p>
                  {template.description ? (
                    <p className="text-muted/80 mt-1 max-w-xl text-[11px] leading-6">
                      {template.description}
                    </p>
                  ) : null}
                </div>

                {canManage ? (
                  <TemplateStatusToggle template={template} />
                ) : (
                  <p className="text-muted text-[11px]">仅负责人可启停模板</p>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>版本</th>
                      <th className={thClass}>变更说明</th>
                      <th className={thClass}>发布时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {template.versions.map((version) => (
                      <tr key={version.id}>
                        <td className={`${tdClass} font-mono`}>v{version.version}</td>
                        <td className={tdClass}>{version.changelog ?? "—"}</td>
                        <td className={tdClass}>{formatDateTime(version.publishedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
