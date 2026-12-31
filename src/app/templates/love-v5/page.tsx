import type { Metadata } from "next";
import Link from "next/link";
import { todayInTimeZone } from "@/lib/love-days";
import { LOVE_TEMPLATE_NAV_OPTIONS } from "@/lib/love-templates";
import {
  CINEMATIC_IMAGES,
  cinematicDemoConfig,
} from "@/features/cinematic-anniversary/cinematic-config";
import { CinematicAnniversaryExperience } from "@/features/cinematic-anniversary/cinematic-experience";

/**
 * 恋爱纪念日 · 时光放映厅（love-v5 / cinematic-dark）模板示例页（/templates/love-v5）。
 * 纯前端配置驱动：演示情侣为林屿 & 苏念，8 个电影章节与 24 张素材均可在 cinematic-config.ts 中替换。
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "恋爱纪念日 · 时光放映厅 · 模板示例",
  description:
    "深色电影叙事恋爱纪念日模板：电影片头、章节标题卡、宽幅剧照、胶片画廊、时间轴、动态相爱天数与一封可展开的信。",
  openGraph: {
    title: "恋爱纪念日 · 时光放映厅 · 模板示例 · 时屿",
    description: "我们的故事，正在放映：从遇见你的那一刻起，每一天都值得被珍藏。",
    images: [{ url: CINEMATIC_IMAGES.sunsetSeaside, alt: "海边夕阳下牵手的我们" }],
  },
};

export default function CinematicTemplatePage() {
  return (
    <div className="relative bg-[#0b0a0a] pb-20">
      <noscript>
        <style>{`.cinematic-reveal{opacity:1!important;transform:none!important}`}</style>
      </noscript>

      <CinematicAnniversaryExperience
        config={cinematicDemoConfig}
        initialToday={todayInTimeZone()}
      />

      <nav
        aria-label="切换模板风格"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[#4a3a30]/70 bg-black/70 p-1 sm:p-1.5 shadow-[0_16px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur-md">
          {LOVE_TEMPLATE_NAV_OPTIONS.map((option) => {
            const active = option.code === "love-v5";
            return (
              <Link
                key={option.code}
                href={`/templates/${option.code}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-2.5 py-2 text-[10px] whitespace-nowrap transition-colors sm:px-4 sm:text-[11px] ${
                  active
                    ? "bg-[#C9A875] font-medium text-[#120e0c]"
                    : "text-white/70 hover:text-white"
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
