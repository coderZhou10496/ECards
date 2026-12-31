import type { Metadata } from "next";
import Link from "next/link";
import { WEB_TEMPLATE_OPTIONS } from "@/lib/web-templates";
import { ConfessionExperience } from "@/features/confession/confession-experience";
import { confessionDemoConfig } from "@/features/confession/confession-config";

/**
 * 恋爱表白模板示例页（/templates/confession-v1）：
 * 发给客户观看的纯前端演示页，演示人物为林屿 & 苏念，故事线单向推进到回应。
 */
export const metadata: Metadata = {
  title: "恋爱表白 · 电影告白 · 模板示例",
  description:
    "电影感恋爱表白网页模板：从相遇、心动、心意、信件、准备到正式告白，8 个章节与「我愿意 / 让我想想」双结局，图片与文字均可替换。",
  openGraph: {
    title: "恋爱表白 · 电影告白 · 模板示例 · 时屿",
    description:
      "有些心动，想认真告诉你。电影感恋爱表白网页模板，从初遇到告白，认真地说一次喜欢。",
    images: [
      {
        url: confessionDemoConfig.images.opening.src,
        alt: confessionDemoConfig.images.opening.alt,
      },
    ],
  },
};

const proposalNavOptions = WEB_TEMPLATE_OPTIONS.filter((option) => option.theme === "PROPOSAL");

export default function ConfessionTemplatePage() {
  return (
    <div className="relative pb-20">
      <ConfessionExperience
        config={confessionDemoConfig}
        showcaseBadge="模板示例 · 恋爱表白 · 图片与文字可替换"
      />

      <nav
        aria-label="切换表白模板"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[#c9a875]/40 bg-[#171211]/90 p-1 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.8)] backdrop-blur-md sm:p-1.5">
          {proposalNavOptions.map((option) => {
            const active = option.code === "confession-v1";
            return (
              <Link
                key={option.code}
                href={`/templates/${option.code}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-2 text-[11px] whitespace-nowrap transition-colors sm:px-4 sm:text-xs ${
                  active
                    ? "bg-[#c9a875] font-medium text-[#171211]"
                    : "text-[#f3e9dc]/75 hover:text-[#f3e9dc]"
                }`}
              >
                {option.shortName}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}