"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, MailOpen, RotateCcw } from "lucide-react";
import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicChapterHeading } from "./cinematic-heading";
import { CinematicReveal } from "./cinematic-reveal";
import { splitParagraphs } from "./cinematic-utils";

type LetterStage = "closed" | "opening" | "open";

/** 片尾 · 写给你的信：信封展开动画、完整可读，再看一遍回到顶部 */
export function CinematicLoveLetterSection({
  config,
  onReplay,
}: {
  config: CinematicAnniversaryConfig;
  onReplay: () => void;
}) {
  const { letter } = config;
  const [stage, setStage] = useState<LetterStage>("closed");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!letter.enabled) return null;

  const paragraphs = splitParagraphs(letter.body);

  function openLetter() {
    setStage("opening");
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setStage("open");
    }, 900);
  }

  function replayFromTop() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setStage("closed");
    onReplay();
  }

  return (
    <section id="letter" aria-label="片尾：写给你的信" className="relative overflow-hidden bg-[#0a0808]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_25%,rgba(100,31,39,0.22)_0%,transparent_58%)]"
      />
      <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        <CinematicChapterHeading
          mark={letter.chapterMark}
          title={letter.title}
          intro={letter.intro}
          align="center"
        />

        <div className="relative mx-auto mt-12 max-w-4xl sm:mt-16">
          {stage === "closed" ? (
            <CinematicReveal className="flex flex-col items-center text-center">
              <div className="flex flex-col items-center text-center">
                <div className="cinematic-envelope relative h-36 w-56 sm:h-40 sm:w-64" aria-hidden>
                  <div className="cinematic-envelope-back absolute inset-0 border border-[#8d7455]/70" />
                  <div className="cinematic-envelope-flap absolute inset-x-0 top-0 h-1/2" />
                  <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#c9a875]/70 bg-[#6f232b] shadow-[0_8px_20px_-8px_rgba(0,0,0,0.8)]">
                    <Heart className="h-4 w-4 fill-[#e2bd88] text-[#e2bd88]" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openLetter}
                  className="cinematic-button-gold mt-9 inline-flex min-h-12 items-center gap-2.5 border px-7 py-3 text-[12px] tracking-[0.24em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A875]"
                >
                  <MailOpen aria-hidden className="h-4 w-4" />
                  {letter.buttonText}
                </button>
              </div>
            </CinematicReveal>
          ) : null}

          {stage === "opening" ? (
            <div className="flex flex-col items-center">
              <div className="cinematic-envelope cinematic-envelope-opening relative h-36 w-56 sm:h-40 sm:w-64" aria-hidden>
                <div className="cinematic-envelope-back absolute inset-0 border border-[#8d7455]/70" />
                <div className="cinematic-envelope-card absolute inset-x-4 top-5 bottom-3 border border-[#c9a875]/50 bg-[#f4e8d6]/95" />
                <div className="cinematic-envelope-flap absolute inset-x-0 top-0 h-1/2" />
                <div className="absolute top-1/2 left-1/2 z-10 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#c9a875]/70 bg-[#6f232b]">
                  <Heart className="h-4 w-4 fill-[#e2bd88] text-[#e2bd88]" />
                </div>
              </div>
              <p className="mt-9 font-serif text-sm tracking-[0.12em] text-[#cdbfae]">
                {letter.openingText ?? "正在展开这封信…"}
              </p>
            </div>
          ) : null}

          {stage === "open" ? (
            <article
              aria-label="写给恋人的信"
              className="cinematic-letter-open relative mx-auto max-w-3xl border border-[#4a3a30] bg-[#12100f]/92 px-6 py-8 shadow-[0_40px_90px_-45px_rgba(0,0,0,0.95)] sm:px-10 sm:py-11 lg:px-14"
            >
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#c9a875]/60 to-transparent"
              />
              <div className="flex items-center justify-between gap-4 text-[9px] tracking-[0.28em] text-[#9b8570] uppercase">
                <span>PRIVATE SCREENING · A LETTER FOR YOU</span>
                <span aria-hidden className="hidden h-px flex-1 bg-[#3a2d27] sm:block" />
              </div>

              <p className="mt-8 font-serif text-lg tracking-[0.06em] text-[#f3e9dc] sm:text-xl">
                {letter.greeting}
              </p>
              <div className="mt-6 space-y-4 sm:space-y-5">
                {paragraphs.map((paragraph, index) => (
                  <p
                    key={`${index}-${paragraph.slice(0, 8)}`}
                    className="font-serif text-[14.5px] leading-8 text-[#e2d6c8] sm:text-[15.5px] sm:leading-9"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
              <p className="mt-8 text-right font-serif text-[15px] tracking-[0.06em] text-[#f3e9dc] sm:text-base">
                {letter.signature}
              </p>
              {letter.closing ? (
                <p className="mt-7 border-t border-[#332721] pt-6 text-center font-serif text-[14px] leading-8 tracking-[0.08em] text-[#d6bd97] sm:text-[15px]">
                  {letter.closing}
                </p>
              ) : null}

              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 border-t border-[#332721] pt-7">
                <button
                  type="button"
                  onClick={replayFromTop}
                  className="cinematic-button-outline inline-flex min-h-11 items-center gap-2 border px-5 py-2 text-xs tracking-[0.14em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A875]"
                >
                  <RotateCcw aria-hidden className="h-3.5 w-3.5" />
                  {letter.replayText ?? "再看一遍"}
                </button>
                <p className="text-[10px] tracking-[0.14em] text-[#9b8570]">
                  {letter.replayHint ?? "点击「再看一遍」回到页面顶部，重新观看这部电影"}
                </p>
              </div>
            </article>
          ) : null}
        </div>
      </div>
    </section>
  );
}
