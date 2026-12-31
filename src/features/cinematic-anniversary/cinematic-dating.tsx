"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicChapterHeading } from "./cinematic-heading";
import { CinematicImage } from "./cinematic-lightbox";
import { CinematicReveal } from "./cinematic-reveal";

/** 第四幕：心动约会（横向电影胶片画廊，手机可横向滑动，桌面可用箭头浏览） */
export function CinematicDatingSection({ config }: { config: CinematicAnniversaryConfig }) {
  const items = config.dating.items.filter((item) => item.enabled !== false);
  const reelRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  function scrollReel(direction: 1 | -1) {
    const node = reelRef.current;
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const amount = Math.max(node.clientWidth * 0.72, 260);
    node.scrollBy({ left: direction * amount, behavior: reduce ? "auto" : "smooth" });
  }

  return (
    <section
      id="dating"
      aria-label="第三幕：心动约会"
      className="relative overflow-hidden bg-[#090808]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/3 right-0 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(122,38,47,0.22)_0%,transparent_68%)]"
      />
      <div className="relative py-20 sm:py-28 lg:py-32">
        <div className="mx-auto max-w-7xl px-5 sm:px-10 lg:px-14">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <CinematicChapterHeading
              mark={config.dating.chapterMark}
              title={config.dating.title}
              intro={config.dating.intro}
              className="flex-1"
            />
            <CinematicReveal className="flex shrink-0 items-center gap-4" delay={120}>
              <span className="text-[9px] tracking-[0.26em] text-[#a38d76] uppercase">
                FILM REEL · {String(items.length).padStart(2, "0")} FRAMES
              </span>
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  type="button"
                  onClick={() => scrollReel(-1)}
                  aria-label="向左浏览约会胶片"
                  className="flex h-10 w-10 items-center justify-center border border-[#4a3a30] text-[#e4d4bf] transition-colors hover:border-[#C9A875] hover:text-[#C9A875] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A875]"
                >
                  <ChevronLeft aria-hidden className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollReel(1)}
                  aria-label="向右浏览约会胶片"
                  className="flex h-10 w-10 items-center justify-center border border-[#4a3a30] text-[#e4d4bf] transition-colors hover:border-[#C9A875] hover:text-[#C9A875] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A875]"
                >
                  <ChevronRight aria-hidden className="h-4 w-4" />
                </button>
              </div>
            </CinematicReveal>
          </div>
        </div>

        <CinematicReveal className="mt-10 sm:mt-12" delay={80}>
          <p className="mx-auto max-w-7xl px-5 text-[10px] tracking-[0.18em] text-[#a38d76] sm:hidden sm:px-10">
            ← 左右滑动胶片带，回看每一次心动 →
          </p>
          <div
            ref={reelRef}
            className="no-scrollbar mt-4 flex snap-x snap-mandatory items-start gap-4 overflow-x-auto overflow-y-hidden px-5 pb-6 sm:mt-5 sm:gap-6 sm:px-10 lg:px-14"
            role="list"
            aria-label="约会电影胶片画廊，可左右滑动"
          >
            {items.map((item, index) => (
              <figure
                key={`${item.image}-${index}`}
                role="listitem"
                className="shrink-0 snap-center"
              >
                {item.showImage !== false && item.image ? (
                  <div
                    className={`cinematic-reel-frame ${
                      item.ratio === "portrait"
                        ? "w-[168px] sm:w-[220px]"
                        : "w-[292px] sm:w-[460px]"
                    }`}
                  >
                    <CinematicImage
                      src={item.image}
                      alt={item.caption}
                      caption={item.caption}
                      ratio={item.ratio}
                      sizes="(max-width: 640px) 78vw, 460px"
                    />
                  </div>
                ) : null}
                <figcaption
                  className={`mt-3.5 flex items-start gap-2.5 px-1 ${
                    item.ratio === "portrait" ? "w-[168px] sm:w-[220px]" : "w-[292px] sm:w-[460px]"
                  }`}
                >
                  <span className="cinematic-accent-text mt-0.5 shrink-0 font-serif text-[10px] tracking-[0.16em] tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="font-serif text-[12px] leading-6 text-[#d2c4b4] sm:text-[13px] sm:leading-6">
                    {item.caption}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </CinematicReveal>
      </div>
    </section>
  );
}
