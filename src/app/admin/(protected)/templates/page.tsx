import Link from "next/link";
import { requirePageAdmin } from "@/server/auth/guard";
import { listTemplates } from "@/server/services/template.service";
import { loveUrl } from "@/server/utils/urls";
import { TemplateStatusToggle } from "@/features/templates/template-status-toggle";
import { CopyLinkButton } from "@/features/pages/copy-link-button";
import { formatDateTime } from "@/lib/format";
import { EmptyState } from "@/components/ui/empty-state";
import { cardClass, tableClass, tdClass, thClass } from "@/components/ui/styles";

export const metadata = { title: "模板管理", robots: { index: false, follow: false } };

/** 主题分类的展示顺序与名称；后续新增主题只需在这里补一行，有数据的主题会自动出现标签页 */
const THEME_ORDER = ["LOVE", "PROPOSAL", "BIRTHDAY", "WEDDING", "CHRISTMAS", "NEW_YEAR"] as const;

const THEME_LABELS: Record<string, string> = {
  LOVE: "恋爱纪念日",
  PROPOSAL: "恋爱表白",
  BIRTHDAY: "生日祝福",
  WEDDING: "婚礼祝福",
  CHRISTMAS: "圣诞",
  NEW_YEAR: "新年",
};

function themeLabel(theme: string): string {
  return THEME_LABELS[theme] ?? theme;
}

type PageProps = {
  searchParams: Promise<{ theme?: string | string[] }>;
};

export default async function TemplatesPage({ searchParams }: PageProps) {
  const context = await requirePageAdmin();
  const templates = await listTemplates();
  const canManage = context.admin.role === "OWNER";

  const params = await searchParams;
  const requestedTheme =
    typeof params.theme === "string" ? params.theme.trim().toUpperCase() : "";

  // 按主题分组：只展示有模板的主题，后续新增主题会自动多出一个标签页
  const grouped = new Map<string, typeof templates>();
  for (const template of templates) {
    const list = grouped.get(template.theme);
    if (list) {
      list.push(template);
    } else {
      grouped.set(template.theme, [template]);
    }
  }

  const orderedThemes = [
    ...THEME_ORDER.filter((theme) => grouped.has(theme)),
    ...Array.from(grouped.keys())
      .filter((theme) => !(THEME_ORDER as readonly string[]).includes(theme))
      .sort(),
  ];

  const tabs = orderedThemes.map((theme) => ({
    theme,
    label: themeLabel(theme),
    count: grouped.get(theme)?.length ?? 0,
  }));

  const activeTheme = tabs.some((tab) => tab.theme === requestedTheme)
    ? requestedTheme
    : tabs[0]?.theme;
  const activeLabel = activeTheme ? themeLabel(activeTheme) : "";
  const visibleTemplates = activeTheme ? (grouped.get(activeTheme) ?? []) : [];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-ink font-serif text-xl">模板</h1>
        <p className="text-muted mt-1 text-xs">
          模板是可复用的公共结构；客户网页绑定具体版本，模板更新不会改变已交付页面
        </p>
        <p className="text-muted/80 mt-1 text-[11px] leading-6">
          按主题分类查看：点「查看示例页」先看效果，再把链接发给客户挑选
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
        <>
          <nav
            aria-label="模板主题分类"
            className="border-line no-scrollbar flex gap-1 overflow-x-auto border-b"
          >
            {tabs.map((tab) => {
              const active = tab.theme === activeTheme;
              return (
                <Link
                  key={tab.theme}
                  href={`/admin/templates?theme=${encodeURIComponent(tab.theme)}`}
                  scroll={false}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex shrink-0 items-center gap-1.5 px-3.5 pb-3 pt-2 text-xs transition-colors ${
                    active
                      ? "text-rose-deep font-medium"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active
                        ? "bg-rose-soft text-rose-deep"
                        : "bg-paper-deep text-ink-soft"
                    }`}
                  >
                    {tab.count}
                  </span>
                  <span
                    aria-hidden
                    className={`absolute inset-x-2 -bottom-px h-0.5 rounded-full transition-colors ${
                      active ? "bg-rose" : "bg-transparent"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="space-y-4">
            {visibleTemplates.length === 0 ? (
              <div className={cardClass}>
                <EmptyState
                  title={`还没有「${activeLabel}」模板`}
                  description="在 prisma/seed.ts 中补充该主题模板并执行 npm run db:seed 后即可显示。"
                />
              </div>
            ) : (
              visibleTemplates.map((template) => (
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
                        {themeLabel(template.theme)} · 当前版本 v
                        {template.latestVersion} · 已用于 {template.pageCount} 个网页
                      </p>
                      {template.description ? (
                        <p className="text-muted/80 mt-1 max-w-xl text-[11px] leading-6">
                          {template.description}
                        </p>
                      ) : null}
                      {template.previewKey ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <a
                            href={template.previewKey}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="border-rose/40 text-rose-deep hover:bg-rose-soft/40 inline-flex items-center rounded-full border px-3 py-1.5 text-xs"
                          >
                            查看示例页
                          </a>
                          <CopyLinkButton url={loveUrl(template.previewKey)} />
                        </div>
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
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}