"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { AnniversaryEffects } from "./anniversary-effects";
import type { AnniversaryConfig } from "./anniversary-config";
import { AnniversarySection } from "./anniversary-section";
import { getAnniversarySummary } from "./anniversary-utils";
import { HeroSection } from "./hero-section";
import {
  AnniversaryLightboxProvider,
  type LightboxItem,
} from "./image-lightbox";
import { LoveLetterSection } from "./love-letter-section";
import { MeetingSection } from "./meeting-section";
import {
  DailyMomentsSection,
  DatingSection,
  TravelSection,
} from "./moments-gallery";
import { MusicPlayer } from "./music-player";
import { ScrollNavigation } from "./scroll-navigation";
import { TimelineSection } from "./timeline-section";

function buildLightboxItems(config: AnniversaryConfig): LightboxItem[] {
  const items: LightboxItem[] = [];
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
  for (const item of config.dates.items) {
    if (item.enabled !== false) add(item.image, item.title, item.description);
  }
  add(config.anniversary.mainImage, "恋爱周年纪念日", "恋爱周年纪念日 · 每一年都重新心动");
  add(config.anniversary.secondaryImage, "纪念日交换礼物", "纪念日交换礼物 · 心意藏在细节里");
  return items;
}

export function AnniversaryExperience({
  config,
  initialToday,
}: {
  config: AnniversaryConfig;
  /** 服务端按东八区算好的访问日期（页面 force-dynamic，每次访问实时计算） */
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
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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

  return (
    <AnniversaryLightboxProvider items={lightboxItems}>
      <ScrollNavigation />
      <AnniversaryShell>
        <AnniversaryEffects active={summary.isAnniversaryDay} />

        {config.page.showcaseBadge ? (
          <div className="pointer-events-none fixed inset-x-0 top-0 z-[65] flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <p className="rounded-full border border-white/25 bg-black/55 px-4 py-1.5 text-[11px] tracking-wide text-white shadow-sm backdrop-blur">
              {config.page.showcaseBadge}
            </p>
          </div>
        ) : null}

        <HeroSection
          config={config}
          anniversaryDate={summary.anniversaryDate}
          onEnter={scrollToMeeting}
        />
        <MeetingSection config={config} />
        <DailyMomentsSection config={config} />
        <DatingSection config={config} />
        <TravelSection config={config} />
        <TimelineSection config={config} />
        <AnniversarySection config={config} summary={summary} />
        <LoveLetterSection config={config} />

        <footer className="bg-[#f1e5d7] py-9 text-center text-[#937966]">
          <p className="text-[10px] tracking-[0.32em]">时屿 · 为你们保存这一刻</p>
          <p className="mt-2 font-serif text-[11px] tracking-[0.12em] text-[#a58b76]">
            {config.couple.maleName} &amp; {config.couple.femaleName} · 恋爱纪念册
          </p>
        </footer>

        <MusicPlayer music={config.music} />
      </AnniversaryShell>
    </AnniversaryLightboxProvider>
  );
}

function AnniversaryShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative w-full overflow-x-hidden bg-[#fbf6ee] pb-24 font-sans text-[#2f2620] antialiased">
      {children}
    </div>
  );
}
