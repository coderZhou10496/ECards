"use client";

import { useEffect, useRef } from "react";
import { Mail } from "lucide-react";
import type { LetterConfessionConfig, LetterImage } from "./letter-config";
import { LetterPhoto } from "./letter-lightbox";
import { LetterReveal } from "./letter-reveal";
import { formatLetterDate, parseEmphasis, splitParagraphs } from "./letter-utils";

export type LetterPaperStage = "collapsed" | "opening" | "expanded";

function scrollBehavior(): ScrollBehavior {
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

function LetterParagraph({ text }: { text: string }) {
  const segments = parseEmphasis(text);
  return (
    <>
      {segments.map((segment, index) =>
        segment.emphasis ? (
          <strong
            key={index}
            className="letter-hand inline-block text-[1.38em] leading-snug font-normal tracking-[0.06em] text-[var(--letter-accent)]"
          >
            {segment.text}
          </strong>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}

/** 模块 05 · 认真写下这些话：可展开 / 收起的大幅信纸与完整告白信 */
export function LetterMainLoveLetterSection({
  copy,
  image,
  senderName,
  recipientName,
  stage,
  onExpand,
  onSkipAnimation,
  onClose,
}: {
  copy: LetterConfessionConfig["copy"]["letter"];
  image: LetterImage;
  senderName: string;
  recipientName: string;
  stage: LetterPaperStage;
  onExpand: () => void;
  onSkipAnimation: () => void;
  onClose: () => void;
}) {
  const paperRef = useRef<HTMLDivElement>(null);
  const wasCollapsedRef = useRef(true);

  useEffect(() => {
    if (stage === "collapsed") {
      wasCollapsedRef.current = true;
      return;
    }
    if (!wasCollapsedRef.current) return;
    wasCollapsedRef.current = false;
    const timer = window.setTimeout(() => {
      const node = paperRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight * 0.62) {
        node.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const dateLabel = formatLetterDate(copy.date);
  const paragraphs = splitParagraphs(copy.content);
  const lastParagraph = paragraphs[paragraphs.length - 1];
  const lastIsSignature = paragraphs.length > 1 && lastParagraph === senderName;
  const bodyParagraphs = lastIsSignature ? paragraphs.slice(0, -1) : paragraphs;

  return (
    <section
      id="main-letter"
      aria-label="认真写下这些话：完整告白信"
      className="letter-paper-bg relative py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1020px] px-4 sm:px-8">
        <div className="flex flex-col items-center gap-6 text-center md:flex-row md:items-end md:justify-between md:text-left">
          <LetterReveal className="max-w-2xl">
            <p className="text-[10px] tracking-[0.24em] text-[var(--letter-accent)] sm:text-[11px]">
              {copy.label}
            </p>
            <h2 className="mt-4 font-serif text-[clamp(1.55rem,4.2vw,2.35rem)] leading-snug tracking-[0.02em] text-[var(--letter-ink)]">
              {copy.title}
            </h2>
            <p className="mt-3 font-serif text-[15px] leading-8 text-[var(--letter-muted)]">
              {copy.prompt}
            </p>
          </LetterReveal>
          <LetterReveal delay={100} className="flex w-full justify-center md:w-auto md:shrink-0 md:justify-end">
            <div className="w-full max-w-[320px] sm:max-w-[360px] md:w-[240px] md:max-w-none lg:w-[280px]">
              <LetterPhoto
                image={image}
                frame="paper"
                aspectClass="aspect-[4/5]"
                sizes="(max-width: 768px) 88vw, 280px"
                className="md:rotate-[1.5deg]"
              />
            </div>
          </LetterReveal>
        </div>

        <div ref={paperRef} className="mx-auto mt-10 max-w-[820px] scroll-mt-4 sm:mt-12">
          {stage === "collapsed" ? (
            <LetterReveal>
              <div className="letter-paper-sheet relative overflow-hidden border border-[#e0cfb9] bg-[#fffdf8] px-6 py-12 text-center shadow-[0_32px_74px_-44px_rgba(81,70,61,0.55)] sm:px-10 sm:py-16">
                <div className="mx-auto flex w-fit flex-col items-center">
                  <div className="relative grid h-24 w-32 place-items-center">
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-16 rounded-[4px] border border-[#dccab4] bg-[#f7eee0] shadow-[0_10px_20px_-14px_rgba(81,70,61,0.45)]"
                    />
                    <span
                      aria-hidden
                      className="absolute inset-x-2 bottom-4 h-16 rotate-[-2deg] rounded-[3px] border border-[#e4d5c1] bg-[#fffdf8]"
                    />
                    <span
                      aria-hidden
                      className="absolute top-1 h-12 w-32 rounded-t-[4px] border border-[#dccab4] bg-[#efe2cf]"
                      style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
                    />
                    <Mail
                      aria-hidden
                      className="relative z-10 mt-10 h-5 w-5 text-[var(--letter-accent)]"
                    />
                  </div>
                  <p className="mt-7 font-serif text-base text-[var(--letter-ink)]">
                    {copy.prompt}
                  </p>
                </div>

                <div className="mt-8 flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={onExpand}
                    aria-expanded={false}
                    aria-controls="letter-full-content"
                    className="letter-button-primary inline-flex min-h-12 items-center gap-2 px-7 text-sm tracking-[0.12em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--letter-accent)]"
                  >
                    <Mail aria-hidden className="h-4 w-4" />
                    {copy.openButton}
                  </button>
                  <button
                    type="button"
                    onClick={onSkipAnimation}
                    className="inline-flex min-h-10 items-center border-b border-transparent px-2 text-xs tracking-[0.08em] text-[var(--letter-muted)] transition-colors hover:border-[var(--letter-accent)]/40 hover:text-[var(--letter-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
                  >
                    {copy.skipButton}
                  </button>
                </div>
              </div>
            </LetterReveal>
          ) : (
            <article
              id="letter-full-content"
              ref={paperRef}
              className={`letter-paper-sheet relative border border-[#dfceb7] bg-[#fffdf8] px-5 py-8 shadow-[0_34px_78px_-46px_rgba(81,70,61,0.58)] sm:px-11 sm:py-12 lg:px-14 ${
                stage === "opening" ? "letter-paper-unfold" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-4 border-b border-dashed border-[#d9c8b3] pb-5">
                <p className="letter-hand text-[17px] tracking-[0.06em] text-[var(--letter-ink)] sm:text-xl">
                  致：{recipientName}
                </p>
                {dateLabel ? (
                  <span className="letter-hand mt-1 inline-block -rotate-3 rounded-sm border border-dashed border-[var(--letter-accent)]/45 px-2.5 py-1 text-[11px] tracking-[0.08em] text-[var(--letter-accent)]/85">
                    {dateLabel}
                  </span>
                ) : null}
              </div>

              {stage === "opening" ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#e5d6c2] pb-4">
                  <p role="status" className="text-xs tracking-[0.1em] text-[var(--letter-muted)]">
                    {copy.openingText}
                  </p>
                  <button
                    type="button"
                    onClick={onSkipAnimation}
                    className="inline-flex min-h-10 items-center border-b border-[var(--letter-accent)]/40 px-1 text-xs tracking-[0.08em] text-[var(--letter-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
                  >
                    {copy.skipButton}
                  </button>
                </div>
              ) : null}

              <div className="mt-7 space-y-5 font-serif text-[15px] leading-[2.05] tracking-[0.01em] text-[var(--letter-ink)]/92 sm:text-[16.5px] sm:leading-[2.1]">
                {bodyParagraphs.map((paragraph, index) => (
                  <p key={`${index}-${paragraph.slice(0, 10)}`} className="whitespace-pre-wrap">
                    <LetterParagraph text={paragraph} />
                  </p>
                ))}
              </div>

              <div className="mt-9 flex flex-col items-end gap-2 border-t border-dashed border-[#d9c8b3] pt-6">
                {lastIsSignature ? (
                  <p className="letter-hand text-xl tracking-[0.08em] text-[var(--letter-ink)] sm:text-2xl">
                    {lastParagraph}
                  </p>
                ) : null}
                <p className="text-xs tracking-[0.04em] text-[var(--letter-muted)]">
                  {copy.footerNote}
                </p>
                <span
                  aria-hidden
                  className="letter-hand letter-stamp-in mt-3 inline-flex h-14 w-14 -rotate-6 items-center justify-center rounded-full border-[1.5px] border-double border-[var(--letter-accent)]/60 text-center text-[10px] leading-[1.35] tracking-[0.08em] text-[var(--letter-accent)]/85"
                >
                  {copy.stamp}
                </span>
              </div>

              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={onClose}
                  aria-expanded
                  aria-controls="letter-full-content"
                  className="letter-button-outline inline-flex min-h-11 items-center gap-2 px-5 text-xs tracking-[0.1em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
                >
                  {copy.closeButton}
                </button>
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}