import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * 服务端分页组件：用链接跳转，保留现有查询参数。
 * 不依赖客户端状态，刷新/分享链接后筛选条件不会丢。
 */
export function PaginationNav({
  basePath,
  params,
  page,
  totalPages,
  total,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  totalPages: number;
  total: number;
}) {
  if (totalPages <= 1) {
    return <p className="text-muted text-xs">共 {total} 条</p>;
  }

  const href = (target: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) search.set(key, value);
    }
    if (target > 1) search.set("page", String(target));
    const query = search.toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);
  for (let index = start; index <= end; index += 1) pages.push(index);

  return (
    <nav aria-label="分页" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-muted text-xs">
        共 {total} 条 · 第 {page} / {totalPages} 页
      </p>

      <div className="flex items-center gap-1.5">
        <PageLink href={href(page - 1)} disabled={page <= 1}>
          上一页
        </PageLink>

        {pages.map((item) => (
          <PageLink key={item} href={href(item)} active={item === page}>
            {item}
          </PageLink>
        ))}

        <PageLink href={href(page + 1)} disabled={page >= totalPages}>
          下一页
        </PageLink>
      </div>
    </nav>
  );
}

function PageLink({
  href,
  children,
  active,
  disabled,
}: {
  href: string;
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
}) {
  const className = cn(
    "min-w-8 rounded-lg px-2.5 py-1.5 text-center text-xs transition-colors",
    active
      ? "bg-rose-soft text-rose-deep font-medium"
      : "border-line text-ink-soft hover:bg-paper-deep/60 border bg-white",
    disabled && "pointer-events-none opacity-40",
  );

  if (disabled) {
    return (
      <span aria-disabled="true" className={className}>
        {children}
      </span>
    );
  }

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
