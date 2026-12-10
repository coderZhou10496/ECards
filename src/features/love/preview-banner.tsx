import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** 预览提示条：明确告诉商家「客户现在看不到」，并提供回后台的入口 */
export function PreviewBanner() {
  return (
    <div className="border-gold/30 fixed inset-x-0 top-0 z-40 border-b bg-[#fdf6e8]/95 px-3 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="text-ink-soft mx-auto flex h-9 w-full max-w-[30rem] items-center justify-between gap-3 text-[11px]">
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="bg-gold h-1.5 w-1.5 rounded-full" aria-hidden />
          预览模式 · 客户不可见
        </span>
        <Link
          href="/admin/pages"
          className="text-rose-deep inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap underline underline-offset-2"
        >
          <ArrowLeft aria-hidden className="h-3 w-3" />
          返回后台
        </Link>
      </div>
    </div>
  );
}
