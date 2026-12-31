"use client";

import { ArrowDown, Heart } from "lucide-react";
import type { LetterConfessionConfig, LetterImage } from "./letter-config";
import { LetterPhoto } from "./letter-lightbox";

export type EnvelopeStage = "closed" | "opening" | "opened";

/** 模块 01 · 收到一封信：信封封面、收件人与蜡封、拆信入口 */
export function LetterEnvelopeHero({
  copy,
  openingImage,
  stage,
  onOpen,
  onSkip,
  onContinue,
  showcaseBadge,
}: {
  copy: LetterConfessionConfig["copy"]["hero"];
  openingImage: LetterImage;
  stage: EnvelopeStage;
  onOpen: () => void;
  onSkip: () => void;
  onContinue: () => void;
  showcaseBadge?: string;
}) {
  return (
    <section
      id="letter-hero"
      aria-label="收到一封信：首页信封封面"
      className="letter-paper-bg relative flex min-h-[100svh] w-full flex-col overflow-hidden"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#d7b5ae]/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-[#8b9d83]/15 blur-3xl"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1080px] flex-1 flex-col items-center justify-center px-5 pt-20 pb-16 text-center sm:px-8 sm:pt-24">
        {showcaseBadge ? (
          <p className="absolute top-[max(3.6rem,calc(env(safe-area-inset-top)+3rem))] left-1/2 max-w-[92vw] -translate-x-1/2 truncate rounded-full border border-[#d8c7b3] bg-[#fffdf8]/80 px-3.5 py-1.5 text-[10px] tracking-[0.06em] text-[var(--letter-muted)] shadow-[0_8px_20px_-16px_rgba(81,70,61,0.5)] sm:top-6 sm:text-[11px]">
            {showcaseBadge}
          </p>
        ) : null}

        <p className="letter-fade-in text-[10px] tracking-[0.34em] text-[var(--letter-accent)] uppercase sm:text-[11px]">
          {copy.eyebrow}
        </p>
        <h1 className="letter-fade-in mt-5 max-w-[17em] text-balance font-serif text-[clamp(1.85rem,6.2vw,3.4rem)] leading-[1.25] font-normal tracking-[0.03em] text-[var(--letter-ink)]">
          {copy.title}
        </h1>
        <p className="letter-fade-in mt-4 max-w-xl text-[14px] leading-7 text-[var(--letter-muted)] sm:text-[15px]">
          {copy.subtitle}
        </p>

        <div className="relative mt-12 w-full max-w-[650px]">
          {/* 图片 01：放在信封背后的照片夹页 */}
          <div className="absolute -top-7 right-0 z-0 w-[43%] rotate-[4deg] sm:-right-3 sm:w-[42%]">
            <LetterPhoto
              image={openingImage}
              frame="paper"
              aspectClass="aspect-[16/10]"
              sizes="(max-width: 640px) 42vw, 280px"
              priority
              className="shadow-[0_20px_44px_-26px_rgba(81,70,61,0.55)]"
            />
          </div>

          <button
            type="button"
            onClick={onOpen}
            tabIndex={stage === "closed" ? 0 : -1}
            aria-hidden={stage !== "closed"}
            aria-label={
              stage === "opened"
                ? `${copy.continueButton}：${copy.recipientLabel}，${copy.senderLabel}`
                : `${copy.button}：${copy.recipientLabel}，${copy.senderLabel}`
            }
            className={`letter-envelope relative z-10 mx-auto block aspect-[1.52] w-[88%] max-w-[560px] cursor-pointer text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--letter-accent)] sm:w-[92%] ${
              stage === "opening" ? "is-opening" : ""
            } ${stage === "opened" ? "is-opened" : ""}`}
          >
            <span
              aria-hidden
              className="letter-envelope-body absolute inset-0 rounded-[8px] border border-[#d6c1a5] bg-[#f7efe1] shadow-[0_34px_70px_-30px_rgba(81,60,48,0.55)]"
            />
            <span
              aria-hidden
              className="letter-envelope-sheet absolute inset-x-[7%] top-[7%] bottom-[13%] z-10 flex flex-col gap-2 overflow-hidden rounded-[4px] border border-[#e0d0bc] bg-[#fffdf8] px-5 pt-5 text-left shadow-[0_8px_18px_-12px_rgba(81,70,61,0.4)]"
            >
              <span className="font-serif text-[11px] tracking-[0.12em] text-[var(--letter-accent)]">
                {copy.recipientLabel}
              </span>
              <span className="h-px w-4/5 bg-[#d8c7b3]" />
              <span className="h-px w-full bg-[#e8dccd]" />
              <span className="h-px w-11/12 bg-[#e8dccd]" />
              <span className="h-px w-3/4 bg-[#e8dccd]" />
              <span className="mt-1 font-serif text-[10px] text-[var(--letter-muted)]">
                {copy.senderLabel}
              </span>
            </span>
            <span aria-hidden className="letter-envelope-pocket absolute inset-0 z-20 rounded-b-[8px]" />
            <span aria-hidden className="letter-envelope-flap absolute inset-x-0 top-0 z-30 h-[58%] origin-top" />
            <span
              aria-hidden
              className="letter-envelope-seal absolute top-[53%] left-1/2 z-40 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0.5 rounded-full border border-[#c9a27c]/60 bg-[#8f4b47] text-[#f8ead9] shadow-[0_10px_22px_-10px_rgba(70,35,32,0.8)] sm:h-16 sm:w-16"
            >
              <Heart className="h-3 w-3 fill-current" />
              <span className="text-[7px] leading-none font-medium tracking-[0.2em] sm:text-[8px]">
                {copy.seal}
              </span>
            </span>
            <span
              aria-hidden
              className="letter-postmark absolute top-3 right-3 z-40 hidden h-14 w-14 rotate-12 flex-col items-center justify-center rounded-full border border-dashed border-[var(--letter-accent)]/45 text-center text-[6px] leading-[1.35] tracking-[0.12em] text-[var(--letter-accent)]/75 sm:flex sm:h-16 sm:w-16 sm:text-[7px]"
            >
              <span>SHIYU</span>
              <span>PRIVATE</span>
              <span>001</span>
            </span>
            <span
              aria-hidden
              className="letter-hand absolute bottom-3.5 left-4 z-30 text-[12px] tracking-[0.06em] text-[var(--letter-ink)] sm:bottom-5 sm:left-6 sm:text-[14px]"
            >
              {copy.recipientLabel}
            </span>
            <span
              aria-hidden
              className="letter-hand absolute right-4 bottom-3.5 z-30 text-[11px] tracking-[0.06em] text-[var(--letter-muted)] sm:right-6 sm:bottom-5 sm:text-[12px]"
            >
              {copy.senderLabel}
            </span>
          </button>
        </div>

        {stage === "opening" ? (
          <div className="mt-7 flex flex-col items-center gap-2">
            <p role="status" className="letter-hand text-sm tracking-[0.08em] text-[var(--letter-accent)]">
              {copy.openingText}
            </p>
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex min-h-11 items-center border-b border-[var(--letter-accent)]/40 px-2 text-xs tracking-[0.1em] text-[var(--letter-muted)] transition-colors hover:text-[var(--letter-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
            >
              {copy.skipButton}
            </button>
          </div>
        ) : stage === "opened" ? (
          <div className="mt-7 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={onContinue}
              className="letter-button-primary inline-flex min-h-12 items-center gap-2 px-7 text-sm tracking-[0.12em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--letter-accent)]"
            >
              {copy.continueButton}
              <ArrowDown aria-hidden className="h-4 w-4" />
            </button>
            <p className="text-xs tracking-[0.08em] text-[var(--letter-muted)]">{copy.hint}</p>
          </div>
        ) : (
          <div className="mt-7 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={onOpen}
              className="letter-button-primary inline-flex min-h-12 items-center gap-2 px-7 text-sm tracking-[0.12em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--letter-accent)]"
            >
              {copy.button}
              <ArrowDown aria-hidden className="h-4 w-4" />
            </button>
            <p className="text-xs tracking-[0.08em] text-[var(--letter-muted)]">{copy.hint}</p>
          </div>
        )}
      </div>
    </section>
  );
}
