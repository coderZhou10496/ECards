"use client";

import { useCallback, useMemo, type CSSProperties } from "react";
import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicDailySection } from "./cinematic-daily";
import { CinematicDatingSection } from "./cinematic-dating";
import { CinematicEffects } from "./cinematic-effects";
import { CinematicFooter } from "./cinematic-footer";
import { CinematicHeroSection } from "./cinematic-hero";
import {
  CinematicLightboxProvider,
  type CinematicLightboxItem,
} from "./cinematic-lightbox";
import { CinematicLoveLetterSection } from "./cinematic-letter";
import { CinematicMeetingSection } from "./cinematic-meeting";
import { CinematicMilestonesSection } from "./cinematic-milestones";
import { CinematicMusicPlayer } from "./cinematic-music";
import { CinematicNavigation } from "./cinematic-navigation";
import { CinematicAnniversarySection } from "./cinematic-anniversary";
import { CinematicTravelSection } from "./cinematic-travel";
import { formatDotDate, getAnniversarySummary } from "./cinematic-utils";

function buildLightboxItems(config: CinematicAnniversaryConfig): CinematicLightboxItem[] {
  const items: CinematicLightboxItem[] = [];
  const seen = new Set<string>();
  const add = (src: string, alt: string, caption?: string) => {
    if (!src || seen.has(src)) return;
    seen.add(src);
    items.push({ src, alt, caption });
  };

  add(config.hero.image, "海边夕阳下牵手的我们", "海边夕阳牵手 · 想把这一刻留得久一点");
  if (config.meeting.enabled) {
    add(config.meeting.image, "第一次相遇", config.meeting.tag);
  }
  for (const item of config.daily.items) {
    if (item.enabled !== false) add(item.image, item.caption, item.caption);
  }
  for (const item of config.dating.items) {
    if (item.enabled !== false) add(item.image, item.caption, item.caption);
  }
  for (const item of config.travel.items) {
    if (item.enabled !== false) add(item.image, item.caption, item.caption);
  }
  for (const item of config.milestones.items) {
    if (item.enabled !== false) add(item.image, item.title, item.description);
  }
  add(config.anniversary.mainImage, "恋爱周年纪念日", "恋爱周年纪念日 · 每一年都重新心动");
  add(config.anniversary.secondaryImage, "纪念日交换礼物", "纪念日交换礼物 · 心意藏在细节里");
  return items;
}

/** 时光放映厅主体验：纯前端配置驱动，8 个章节按电影叙事顺序渲染 */
export function CinematicAnniversaryExperience({
  config,
  initialToday,
}: {
  config: CinematicAnniversaryConfig;
  /** 服务端按东八区算好的访问日期；页面 force-dynamic，每次访问实时计算 */
  initialToday: string;
}) {
  const summary = useMemo(
    () =>
      getAnniversarySummary(
        config.couple.relationshipStartDate,
        initialToday,
        config.anniversaryTarget,
      ),
    [config.anniversaryTarget, config.couple.relationshipStartDate, initialToday],
  );
  const lightboxItems = useMemo(() => buildLightboxItems(config), [config]);

  const scrollBehavior = useCallback((): ScrollBehavior => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return "auto";
    }
    return "smooth";
  }, []);

  const scrollToMeeting = useCallback(() => {
    document.getElementById("meeting")?.scrollIntoView({
      behavior: scrollBehavior(),
      block: "start",
    });
  }, [scrollBehavior]);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }, [scrollBehavior]);

  const startLabel = formatDotDate(config.couple.relationshipStartDate);
  const anniversaryLabel = formatDotDate(
    summary.anniversaryDate || config.couple.relationshipStartDate,
  );

  return (
    <CinematicLightboxProvider items={lightboxItems}>
      <div
        className="cinematic-root relative w-full overflow-x-hidden bg-[#0b0a0a] pb-24 font-sans text-[#efe5d8] antialiased"
        style={{ "--cinematic-accent": config.page.accentColor } as CSSProperties}
      >
        <CinematicNavigation />
        <CinematicEffects active={summary.isAnniversaryDay} />

        {config.page.showcaseBadge ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[65] flex justify-center px-3 pt-[max(0.6rem,env(safe-area-inset-top))]">
            <p className="max-w-full truncate rounded-full border border-[#c9a875]/30 bg-[#0d0b0a]/80 px-4 py-1.5 text-[10px] tracking-[0.06em] text-[#e6d5ba] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.8)] backdrop-blur sm:text-[11px]">
              {config.page.showcaseBadge}
            </p>
          </div>
        ) : null}

        <CinematicHeroSection
          config={config}
          startLabel={startLabel}
          anniversaryLabel={anniversaryLabel}
          onEnter={scrollToMeeting}
        />
        <CinematicMeetingSection config={config} />
        <CinematicDailySection config={config} />
        <CinematicDatingSection config={config} />
        <CinematicTravelSection config={config} />
        <CinematicMilestonesSection config={config} />
        <CinematicAnniversarySection config={config} summary={summary} today={initialToday} />
        <CinematicLoveLetterSection config={config} onReplay={scrollToTop} />
        <CinematicFooter config={config} onBackToTop={scrollToTop} />

        <CinematicMusicPlayer music={config.music} />
      </div>
    </CinematicLightboxProvider>
  );
}
