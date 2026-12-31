import type { Metadata } from "next";
import Link from "next/link";
import { WEB_TEMPLATE_OPTIONS } from "@/lib/web-templates";
import { letterConfessionDemoConfig } from "@/features/letter-confession/letter-config";
import { LetterConfessionExperience } from "@/features/letter-confession/letter-experience";

/**
 * 恋爱表白模板二 · 一封写给你的信（/templates/confession-v2）。
 * 纯前端配置驱动：演示人物为林屿 & 苏念，8 个模块与 12 张素材均可在 letter-config.ts 中替换。
 */
export const metadata: Metadata = {
  title: "恋爱表白 · 一封写给你的信 · 模板示例",
  description:
    "复古信笺恋爱表白网页模板：拆开信封，读完攒了很久的喜欢，再认真回答「我愿意」或「让我想想」。图片与文字均可替换。",
  openGraph: {
    title: "恋爱表白 · 一封写给你的信 · 模板示例 · 时屿",
    description: "有些话，想写在纸上，慢慢读给你听。",
    images: [
      {
        url: letterConfessionDemoConfig.images.opening.src,
        alt: letterConfessionDemoConfig.images.opening.alt,
      },
    ],
  },
};

const proposalNavOptions = WEB_TEMPLATE_OPTIONS.filter((option) => option.theme === "PROPOSAL");

export default function LetterConfessionTemplatePage() {
  return (
    <div className="relative bg-[#f6f0e5] pb-20">
      <LetterConfessionExperience
        config={letterConfessionDemoConfig}
        showcaseBadge="模板示例 · 恋爱表白 · 一封写给你的信 · 图片与文字可替换"
      />

      <nav
        aria-label="切换表白模板"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[#d8c7b0]/80 bg-[#fffaf2]/90 p-1 shadow-[0_16px_40px_-20px_rgba(81,70,61,0.6)] backdrop-blur-md sm:p-1.5">
          {proposalNavOptions.map((option) => {
            const active = option.code === "confession-v2";
            return (
              <Link
                key={option.code}
                href={`/templates/${option.code}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-2 text-[11px] whitespace-nowrap transition-colors sm:px-4 sm:text-xs ${
                  active
                    ? "bg-[#9b625d] font-medium text-[#fffaf4]"
                    : "text-[#51463d]/75 hover:text-[#51463d]"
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
