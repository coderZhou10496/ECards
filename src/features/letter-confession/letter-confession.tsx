"use client";

import type { LetterConfessionConfig, LetterImage } from "./letter-config";
import { LetterPhoto } from "./letter-lightbox";
import { LetterReveal } from "./letter-reveal";

export type LetterResponse = "pending" | "accepted" | "thinking";

/** 模块 07 · 最后一页，想亲口告诉你：正式告白与两个同等尊重的回应按钮 */
export function LetterConfessionSection({
  copy,
  images,
  response,
  onRespond,
}: {
  copy: LetterConfessionConfig["copy"]["confession"];
  images: { courage: LetterImage; confession: LetterImage };
  response: LetterResponse;
  onRespond: (next: "accepted" | "thinking") => void;
}) {
  return (
    <section
      id="confession"
      aria-label="最后一页：正式告白"
      className="letter-paper-bg relative py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1020px] px-4 sm:px-8">
        <LetterReveal className="mx-auto max-w-2xl text-center">
          <p className="text-[10px] tracking-[0.24em] text-[var(--letter-accent)] sm:text-[11px]">
            {copy.label}
          </p>
          <h2 className="mt-4 font-serif text-[clamp(1.55rem,4.2vw,2.35rem)] leading-snug tracking-[0.02em] text-[var(--letter-ink)]">
            {copy.title}
          </h2>
        </LetterReveal>

        {/* 图片 11 + 前奏：先轻轻出现 */}
        <div className="mx-auto mt-10 grid max-w-[820px] items-center gap-7 md:grid-cols-[200px_1fr] md:gap-10">
          <LetterReveal className="mx-auto w-full max-w-[190px] md:max-w-[200px]">
            <LetterPhoto
              image={images.courage}
              frame="tape"
              aspectClass="aspect-[3/4]"
              sizes="(max-width: 768px) 55vw, 200px"
              className="md:rotate-[-1.8deg]"
            />
          </LetterReveal>
          <LetterReveal delay={120}>
            <div className="space-y-4 text-center font-serif text-[15px] leading-[2] text-[var(--letter-ink)]/90 sm:text-base md:text-left">
              {copy.prelude.map((paragraph, index) => (
                <p key={index} className="whitespace-pre-wrap">
                  {paragraph}
                </p>
              ))}
            </div>
          </LetterReveal>
        </div>

        {/* 最后一页信纸：图片 12 + 核心告白 + 最终问题 */}
        <LetterReveal delay={120} className="mx-auto mt-10 max-w-[820px] sm:mt-12">
          <article className="letter-paper-sheet relative border border-[#dfceb7] bg-[#fffdf8] px-5 py-7 shadow-[0_34px_78px_-46px_rgba(81,70,61,0.58)] sm:px-10 sm:py-11">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#d9c8b3] pb-4">
              <span className="text-[9px] tracking-[0.26em] text-[var(--letter-muted)]">
                THE LAST PAGE · MY CONFESSION
              </span>
              <span className="letter-hand text-[11px] tracking-[0.08em] text-[var(--letter-accent)]/85">
                MY CONFESSION
              </span>
            </div>

            <LetterPhoto
              image={images.confession}
              frame="paper"
              aspectClass="aspect-[16/10]"
              sizes="(max-width: 768px) 100vw, 720px"
              className="mt-6"
            />

            <div className="mx-auto mt-7 max-w-2xl text-center">
              <p className="letter-hand letter-underline inline-block text-[clamp(2.1rem,5.6vw,3rem)] leading-tight tracking-[0.08em] text-[var(--letter-accent)]">
                {copy.highlight}
              </p>
              <div className="mt-5 space-y-4 text-left font-serif text-[15px] leading-[2] text-[var(--letter-ink)]/90 sm:text-base">
                {copy.core.map((paragraph, index) => (
                  <p key={index} className="whitespace-pre-wrap">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            <div className="letter-question-card relative mx-auto mt-8 max-w-xl px-5 py-6 text-center sm:px-8 sm:py-7">
              <span aria-hidden className="letter-wax-dot" />
              <p className="font-serif text-[clamp(1.18rem,3.3vw,1.55rem)] leading-relaxed tracking-[0.03em] text-[var(--letter-ink)]">
                {copy.question}
              </p>

              {response === "pending" ? (
                <>
                  <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => onRespond("accepted")}
                      className="letter-button-primary inline-flex min-h-[52px] w-full items-center justify-center px-3 text-[15px] tracking-[0.1em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--letter-accent)]"
                    >
                      {copy.acceptButton}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespond("thinking")}
                      className="letter-button-outline inline-flex min-h-[52px] w-full items-center justify-center px-3 text-[15px] tracking-[0.1em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--letter-accent)]"
                    >
                      {copy.thinkButton}
                    </button>
                  </div>
                  <p className="mt-4 text-xs leading-6 tracking-[0.04em] text-[var(--letter-muted)]">
                    {copy.hint}
                  </p>
                </>
              ) : (
                <p
                  role="status"
                  className="letter-hand mt-5 text-sm leading-7 tracking-[0.06em] text-[var(--letter-muted)]"
                >
                  {copy.chosenNote}
                </p>
              )}
            </div>
          </article>
        </LetterReveal>
      </div>
    </section>
  );
}