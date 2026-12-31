"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Heart, Mail, RotateCcw } from "lucide-react";
import type { AnniversaryConfig } from "./anniversary-config";
import { SectionHeading } from "./section-heading";

type LetterStage = "closed" | "opening" | "open";

/** 08 写给你的信：信封展开动画、展开后完整可读 */
export function LoveLetterSection({ config }: { config: AnniversaryConfig }) {
  const { letter } = config;
  const [stage, setStage] = useState<LetterStage>("closed");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!letter.enabled) return null;

  const paragraphs = letter.body
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  function openLetter() {
    setStage("opening");
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setStage("open");
    }, 900);
  }

  return (
    <section id="letter" aria-label="写给你的信" className="bg-[#f7efe4]">
      <div className="mx-auto max-w-4xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeading
          eyebrow={letter.chapterMark ?? "CHAPTER 08 · LOVE LETTER"}
          index="08"
          title={letter.title}
          align="center"
        />

        {stage === "closed" ? (
          <div className="mt-12 flex flex-col items-center sm:mt-16">
            <div className="grid h-20 w-20 place-items-center rounded-full border border-[#e6d5c0] bg-[#fffaf2] text-[#9c6157] shadow-[0_20px_45px_-30px_rgba(75,50,32,0.55)]">
              <Mail aria-hidden className="h-8 w-8" />
            </div>

            <button
              type="button"
              onClick={openLetter}
              className="group mt-7 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#9c6157] px-7 py-3 text-sm tracking-[0.12em] text-[#fffaf2] shadow-[0_14px_30px_-14px_rgba(110,60,50,0.6)] transition-all duration-300 hover:bg-[#8a5249] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9c6157]"
            >
              <Mail aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-6" />
              {letter.buttonText}
            </button>
          </div>
        ) : null}

        {stage === "opening" ? (
          <div className="mt-12 flex flex-col items-center sm:mt-16" aria-live="polite">
            <div className="relative flex h-56 w-full max-w-xs items-center justify-center" aria-hidden>
              <div className="anniversary-envelope relative h-36 w-64 rounded-[0.8rem] bg-[#e6d0b8] shadow-[0_24px_45px_-24px_rgba(70,45,30,0.55)]">
                <div className="absolute inset-x-3 top-5 h-28 rounded-[0.4rem] bg-[#fffaf0] shadow-inner">
                  <div className="space-y-2 px-4 pt-4">
                    <span className="block h-1.5 w-24 rounded-full bg-[#dcc4ad]" />
                    <span className="block h-1.5 w-32 rounded-full bg-[#e8d5c2]" />
                    <span className="block h-1.5 w-20 rounded-full bg-[#e8d5c2]" />
                  </div>
                </div>
                <div className="anniversary-envelope-flap absolute inset-x-0 top-0 h-[62%] origin-top bg-[#d9bea2]" />
              </div>
            </div>
            <p className="mt-4 font-serif text-sm text-[#7d6250]">{letter.openingText ?? "正在慢慢打开这封信…"}</p>
          </div>
        ) : null}

        {stage === "open" ? (
          <div className="mt-12 sm:mt-16">
            <article
              role="region"
              aria-label="写给恋人的信"
              className="anniversary-fade-up relative mx-auto max-w-2xl overflow-hidden rounded-[1.8rem] border border-[#e5d2bd] bg-[linear-gradient(180deg,#fffbf4_0%,#fdf5e9_100%)] px-6 py-9 shadow-[0_32px_70px_-42px_rgba(75,50,32,0.5)] sm:px-12 sm:py-12"
            >
              <Heart
                aria-hidden
                className="absolute top-5 right-6 h-4 w-4 text-[#d7a99a]/75"
              />
              <p className="font-serif text-lg leading-8 font-medium text-[#3b2e24] sm:text-xl">
                {letter.greeting}
              </p>
              <div className="mt-5 space-y-4 font-serif text-[15px] leading-8 text-[#544337] sm:text-base sm:leading-9">
                {paragraphs.map((paragraph, index) => (
                  <p key={`${index}-${paragraph.slice(0, 12)}`} className="whitespace-pre-line">
                    {paragraph}
                  </p>
                ))}
              </div>
              <p className="mt-8 text-right font-serif text-[15px] leading-8 text-[#4a392e] sm:text-base">
                {letter.signature}
              </p>
              {letter.closing ? (
                <p className="mt-7 border-t border-[#eadbc8] pt-6 text-center font-serif text-[14px] leading-8 tracking-[0.08em] text-[#7d604b] sm:text-[15px]">
                  {letter.closing}
                </p>
              ) : null}
            </article>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setStage("closed")}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#cdb59c] bg-[#fffaf2]/80 px-5 py-2 text-xs text-[#775a45] transition-colors hover:border-[#b79678] hover:bg-[#fffaf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c6157]"
              >
                <RotateCcw aria-hidden className="h-3.5 w-3.5" />
                {letter.reopenText ?? "再看一遍"}
              </button>
              <button
                type="button"
                onClick={() =>
                  window.scrollTo({
                    top: 0,
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                      ? "auto"
                      : "smooth",
                  })
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs text-[#8b6f5b] underline decoration-[#cdb59c] underline-offset-4 transition-colors hover:text-[#5f4433] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c6157]"
              >
                <ArrowUp aria-hidden className="h-3.5 w-3.5" />
                {letter.backToTopText ?? "回到顶部"}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
