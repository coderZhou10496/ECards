import type { Metadata } from "next";
import Link from "next/link";
import { todayInTimeZone } from "@/lib/love-days";
import { LOVE_TEMPLATE_NAV_OPTIONS } from "@/lib/love-templates";
import { AnniversaryExperience } from "@/features/anniversary/anniversary-experience";
import {
  ANNIVERSARY_IMAGES,
  anniversaryDemoConfig,
} from "@/features/anniversary/anniversary-config";

/**
 * 恋爱纪念日 · 时光纪念册（love-v4）模板示例页（/templates/love-v4）。
 * 纯前端配置驱动：演示情侣为林屿 & 苏念，8 个章节与 24 张素材均可在 anniversary-config.ts 中替换。
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "恋爱纪念日 · 时光纪念册 · 模板示例",
  description:
    "温暖电影感恋爱纪念日纪念册：相遇、日常、约会、旅行、重要日子、动态相爱天数、周年花瓣与一封可展开的信。",
  openGraph: {
    title: "恋爱纪念日 · 时光纪念册 · 模板示例 · 时屿",
    description: "写给我们的每一天：从遇见你的那一天开始，平凡的日子也有了特别的意义。",
    images: [{ url: ANNIVERSARY_IMAGES.sunsetSeaside, alt: "海边夕阳牵手的我们" }],
  },
};

export default function AnniversaryTemplatePage() {
  return (
    <div className="relative pb-20">
      <AnniversaryExperience
        config={anniversaryDemoConfig}
        initialToday={todayInTimeZone()}
      />

      <nav
        aria-label="切换模板风格"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-white/20 bg-black/65 p-1 sm:p-1.5 shadow-lg backdrop-blur">
          {LOVE_TEMPLATE_NAV_OPTIONS.map((option) => {
            const active = option.code === "love-v4";
            return (
              <Link
                key={option.code}
                href={`/templates/${option.code}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-2.5 py-2 text-[10px] whitespace-nowrap transition-colors sm:px-4 sm:text-[11px] ${
                  active
                    ? "bg-white font-medium text-[#221e1f]"
                    : "text-white/75 hover:text-white"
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
