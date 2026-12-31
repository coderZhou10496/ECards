"use client";

import { ChevronDown, Heart } from "lucide-react";
import type { AnniversaryConfig } from "./anniversary-config";
import { formatDotDate } from "./anniversary-utils";
import { SafeImage } from "./image-lightbox";

export function HeroSection({
  config,
  anniversaryDate,
  onEnter,
}: {
  config: AnniversaryConfig;
  anniversaryDate: string;
  onEnter: () => void;
}) {
  const { maleName, femaleName, relationshipStartDate } = config.couple;
  const dateRange = `${formatDotDate(relationshipStartDate)} — ${formatDotDate(anniversaryDate)}`;

  return (
    <section
      id="hero"
      aria-label="首页开场"
      className="relative flex min-h-[100svh] w-full flex-col items-center justify-center overflow-hidden bg-[#2b211b] px-5 py-24 text-center text-[#fff8ee]"
    >
      <div className="absolute inset-0" aria-hidden>
        {config.hero.showImage !== false && config.hero.image ? (
          <SafeImage
            src={config.hero.image}
            alt=""
            priority
            sizes="100vw"
            className="scale-[1.03] object-cover object-[center_58%]"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-b from-[#241a15]/58 via-[#3a2a20]/30 to-[#241a15]/78" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,234,206,0.12),transparent_64%)]" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center">
        <p className="anniversary-fade-up text-[10px] tracking-[0.42em] text-[#f4e3cd]/80 sm:text-[11px]">
          {config.hero.brandLine ?? "SHIYU · 时屿 · 恋爱纪念册"}
        </p>

        <h1
          className="anniversary-fade-up mt-7 text-balance font-serif text-[2.4rem] leading-[1.16] font-medium tracking-[0.06em] text-[#fffaf1] drop-shadow-[0_3px_24px_rgba(25,15,10,0.55)] sm:text-6xl md:text-7xl"
          style={{ animationDelay: "120ms" }}
        >
          {config.page.title}
        </h1>

        <p
          className="anniversary-fade-up mt-5 max-w-xl text-balance font-serif text-[15px] leading-8 text-[#fdf4e8]/92 drop-shadow-[0_2px_12px_rgba(25,15,10,0.55)] sm:text-lg sm:leading-9"
          style={{ animationDelay: "240ms" }}
        >
          {config.page.subtitle}
        </p>

        <div
          className="anniversary-fade-up mt-8 flex items-center gap-2.5 font-serif text-base tracking-[0.14em] text-[#fff7ec] sm:text-lg"
          style={{ animationDelay: "360ms" }}
        >
          <span>{maleName}</span>
          <Heart
            aria-hidden
            className="h-3.5 w-3.5 fill-[#e9a79a] text-[#e9a79a]"
          />
          <span className="sr-only">与</span>
          <span>{femaleName}</span>
        </div>

        <p
          className="anniversary-fade-up mt-4 text-[11px] tracking-[0.26em] text-[#f5e5d2]/78 tabular-nums sm:text-xs"
          style={{ animationDelay: "460ms" }}
        >
          {dateRange}
        </p>

        <button
          type="button"
          onClick={onEnter}
          className="anniversary-fade-up group mt-10 inline-flex min-h-12 items-center gap-2 rounded-full border border-white/45 bg-[#fff7ea]/12 px-7 py-3 text-sm tracking-[0.12em] text-[#fff9f0] shadow-[0_10px_35px_-12px_rgba(0,0,0,0.55)] backdrop-blur-md transition-all duration-300 hover:border-white/70 hover:bg-[#fff7ea]/22 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          style={{ animationDelay: "560ms" }}
        >
          {config.hero.buttonText}
          <ChevronDown
            aria-hidden
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5"
          />
        </button>
      </div>

      <div
        aria-hidden
        className="anniversary-fade-up pointer-events-none absolute bottom-7 left-1/2 z-10 -translate-x-1/2 text-[10px] tracking-[0.35em] text-white/55"
        style={{ animationDelay: "800ms" }}
      >
        SCROLL
      </div>
    </section>
  );
}
