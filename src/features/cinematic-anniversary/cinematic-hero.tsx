"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowDown } from "lucide-react";
import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicImagePlaceholder } from "./cinematic-lightbox";

/** 01 电影片头：全屏宽幅剧照 + 深色渐变遮罩 + 主标题与放映入口 */
export function CinematicHeroSection({
  config,
  startLabel,
  anniversaryLabel,
  onEnter,
}: {
  config: CinematicAnniversaryConfig;
  startLabel: string;
  anniversaryLabel: string;
  onEnter: () => void;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasHeroImage = config.hero.showImage !== false && Boolean(config.hero.image);
  const failed = hasHeroImage && failedSrc === config.hero.image;
  const hasBadge = Boolean(config.page.showcaseBadge);

  return (
    <section
      id="hero"
      aria-label="电影片头：我们的故事，正在放映"
      className="relative flex min-h-[100svh] w-full flex-col overflow-hidden bg-[#0a0808]"
    >
      <div className="absolute inset-0">
        {!hasHeroImage ? (
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_24%_30%,rgba(111,35,42,0.38)_0%,transparent_58%),radial-gradient(ellipse_at_78%_72%,rgba(201,168,117,0.18)_0%,transparent_52%),linear-gradient(135deg,#17110f_0%,#241917_50%,#0a0808_100%)]"
          />
        ) : failed ? (
          <CinematicImagePlaceholder label="片头画面暂未载入" />
        ) : (
          <Image
            src={config.hero.image}
            alt={`${config.couple.maleName}与${config.couple.femaleName}在海边夕阳下牵手`}
            fill
            priority
            unoptimized
            sizes="100vw"
            className="object-cover object-center"
            onError={() => setFailedSrc(config.hero.image)}
          />
        )}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,6,6,0.94)_0%,rgba(7,6,6,0.72)_38%,rgba(7,6,6,0.25)_72%,rgba(7,6,6,0.42)_100%)]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,6,6,0.55)_0%,rgba(7,6,6,0.05)_35%,rgba(7,6,6,0.25)_68%,rgba(7,6,6,0.96)_100%)]"
        />
        <div aria-hidden className="cinematic-vignette absolute inset-0" />
        <div aria-hidden className="cinematic-grain absolute inset-0" />
      </div>

      <div
        className={`relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 pb-6 sm:px-10 sm:pb-8 lg:px-14 ${
          hasBadge
            ? "pt-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))]"
            : "pt-[max(1.35rem,env(safe-area-inset-top))]"
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <p className="flex items-center gap-2.5 text-[9px] tracking-[0.24em] text-[#ead7ba]/85 uppercase sm:text-[10px] sm:tracking-[0.3em]">
            <span aria-hidden className="cinematic-accent-bg h-1.5 w-1.5 rounded-full" />
            {config.hero.privateLabel}
          </p>
          <span className="hidden text-[9px] tracking-[0.3em] text-white/35 uppercase sm:block">
            A SHIYU ORIGINAL
          </span>
        </div>

        <div className="mt-auto max-w-3xl pt-28 pb-12 sm:pt-40 sm:pb-16">
          <p className="cinematic-fade-in text-[10px] tracking-[0.46em] text-[#d8c3a4]/90 uppercase sm:text-[11px]">
            {config.hero.eyebrow}
          </p>
          <h1
            className="cinematic-fade-in mt-5 text-balance font-serif text-[1.9rem] leading-[1.2] font-medium tracking-[0.02em] text-[#fbf5ec] drop-shadow-[0_4px_30px_rgba(0,0,0,0.65)] sm:text-6xl sm:leading-[1.12] lg:text-7xl"
            style={{ animationDelay: "120ms" }}
          >
            {config.page.title}
          </h1>
          <p
            className="cinematic-fade-in mt-5 max-w-xl text-pretty font-serif text-[14px] leading-7 text-[#f3e7d8]/88 sm:text-base sm:leading-8"
            style={{ animationDelay: "240ms" }}
          >
            {config.page.subtitle}
          </p>

          <div
            className="cinematic-fade-in mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 font-serif text-sm tracking-[0.14em] text-[#fbf5ec] sm:text-base"
            style={{ animationDelay: "340ms" }}
          >
            <span>{config.couple.maleName}</span>
            <span className="cinematic-accent-text font-light">×</span>
            <span>{config.couple.femaleName}</span>
          </div>
          <p
            className="cinematic-fade-in mt-2.5 text-[11px] tracking-[0.26em] text-[#d8c3a4]/80 tabular-nums sm:text-xs"
            style={{ animationDelay: "400ms" }}
          >
            {startLabel} — {anniversaryLabel}
          </p>

          <div
            className="cinematic-fade-in mt-9 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7"
            style={{ animationDelay: "500ms" }}
          >
            <button
              type="button"
              onClick={onEnter}
              className="cinematic-button-outline group inline-flex min-h-12 items-center gap-2.5 border px-7 py-3 text-[12px] tracking-[0.24em] backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A875]"
            >
              {config.hero.buttonText}
              <ArrowDown
                aria-hidden
                className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-y-0.5"
              />
            </button>
            <p className="text-[10px] tracking-[0.18em] text-[#e8dac7]/65 sm:text-[11px]">
              {config.hero.footerNote}
            </p>
          </div>
        </div>

        <div className="flex items-end justify-between border-t border-white/10 pt-4 text-[8px] tracking-[0.26em] text-white/35 uppercase sm:text-[9px]">
          <span>SHIYU · PRIVATE CINEMA</span>
          <span className="flex items-center gap-2">
            SCROLL
            <span aria-hidden className="block h-4 w-px bg-white/30" />
          </span>
        </div>
      </div>
    </section>
  );
}
