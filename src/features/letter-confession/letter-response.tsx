"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Heart } from "lucide-react";
import type { LetterConfessionConfig } from "./letter-config";
import { LetterReveal } from "./letter-reveal";
import { formatChineseDate, resolvePeopleNames, todayLocalDate } from "./letter-utils";

type AnnivStage = "invite" | "picking" | "saved" | "skipped";

const CELEBRATION_PIECES = [
  { left: "6%", delay: "0ms", duration: "3.1s", drift: "18px", rotate: "70deg", kind: "heart" },
  { left: "13%", delay: "240ms", duration: "2.9s", drift: "-24px", rotate: "120deg", kind: "paper" },
  { left: "21%", delay: "80ms", duration: "3.3s", drift: "30px", rotate: "200deg", kind: "petal" },
  { left: "29%", delay: "420ms", duration: "2.8s", drift: "-12px", rotate: "160deg", kind: "heart" },
  { left: "37%", delay: "160ms", duration: "3.2s", drift: "22px", rotate: "230deg", kind: "paper" },
  { left: "45%", delay: "560ms", duration: "3s", drift: "-28px", rotate: "100deg", kind: "petal" },
  { left: "52%", delay: "20ms", duration: "3.4s", drift: "14px", rotate: "180deg", kind: "heart" },
  { left: "60%", delay: "320ms", duration: "2.9s", drift: "-20px", rotate: "240deg", kind: "paper" },
  { left: "67%", delay: "680ms", duration: "3.1s", drift: "26px", rotate: "130deg", kind: "petal" },
  { left: "74%", delay: "180ms", duration: "3s", drift: "-16px", rotate: "90deg", kind: "heart" },
  { left: "81%", delay: "480ms", duration: "3.2s", drift: "18px", rotate: "210deg", kind: "paper" },
  { left: "88%", delay: "100ms", duration: "2.8s", drift: "-22px", rotate: "170deg", kind: "petal" },
  { left: "94%", delay: "360ms", duration: "3.3s", drift: "10px", rotate: "260deg", kind: "heart" },
] as const;

function Celebration() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {CELEBRATION_PIECES.map((piece, index) => (
        <span
          key={index}
          className={`letter-spark letter-spark-${piece.kind}`}
          style={
            {
              "--letter-spark-left": piece.left,
              "--letter-spark-delay": piece.delay,
              "--letter-spark-duration": piece.duration,
              "--letter-spark-drift": piece.drift,
              "--letter-spark-rotate": piece.rotate,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** 模块 08 · 等待你的回信：根据「我愿意 / 让我想想」只显示一种温柔结尾 */
export function LetterResponseSection({
  copy,
  people,
  response,
}: {
  copy: LetterConfessionConfig["copy"]["ending"];
  people: LetterConfessionConfig["people"];
  response: "accepted" | "thinking";
}) {
  const names = resolvePeopleNames(people);
  const accepted = response === "accepted";
  const content = accepted ? copy.accepted : copy.thinking;
  const anniversary = accepted ? copy.accepted.anniversary : null;

  const [celebrating, setCelebrating] = useState(
    () =>
      accepted &&
      typeof window !== "undefined" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [annivStage, setAnnivStage] = useState<AnnivStage>("invite");
  const [annivDate, setAnnivDate] = useState("");

  useEffect(() => {
    if (!accepted || !celebrating) return;
    const timer = window.setTimeout(() => setCelebrating(false), 3600);
    return () => window.clearTimeout(timer);
  }, [accepted, celebrating]);

  return (
    <section
      id="response"
      aria-label={accepted ? "回信：我愿意" : "回信：让我想想"}
      className="letter-paper-bg relative overflow-hidden py-16 sm:py-24"
    >
      {accepted && celebrating ? <Celebration /> : null}

      <div className="relative z-10 mx-auto max-w-[960px] px-4 sm:px-8">
        <LetterReveal>
          <article
            className={`letter-paper-sheet relative mx-auto max-w-[780px] border px-5 py-10 text-center shadow-[0_36px_82px_-48px_rgba(81,70,61,0.58)] sm:px-12 sm:py-14 ${
              accepted
                ? "letter-paper-unfold border-[#dcc9b1] bg-[#fffdf8]"
                : "border-[#dfd2c2] bg-[#fbf7ef]"
            }`}
          >
            {accepted ? (
              <span
                aria-hidden
                className="letter-hand letter-stamp-in mx-auto mb-6 inline-flex h-24 w-24 -rotate-6 flex-col items-center justify-center rounded-full border-[3px] border-double border-[var(--letter-accent)]/70 text-center text-[15px] tracking-[0.1em] text-[var(--letter-accent)]/90"
              >
                <span>{copy.accepted.stamp}</span>
              </span>
            ) : (
              <span
                aria-hidden
                className="mx-auto mb-6 flex h-10 w-10 items-center justify-center rounded-full border border-[#d7c1b7] bg-[#f3e7dc] text-[var(--letter-accent)]"
              >
                <Heart className="h-4 w-4" />
              </span>
            )}

            <p className="text-[10px] tracking-[0.28em] text-[var(--letter-muted)] uppercase">
              {accepted ? "REPLY RECEIVED · WITH LOVE" : "A GENTLE REPLY · TAKE YOUR TIME"}
            </p>
            <h2 className="mt-4 text-balance font-serif text-[clamp(1.55rem,4.4vw,2.35rem)] leading-snug tracking-[0.02em] text-[var(--letter-ink)]">
              {content.title}
            </h2>

            <div className="mx-auto mt-6 max-w-xl space-y-4 font-serif text-[15px] leading-[2] text-[var(--letter-ink)]/90 sm:text-base">
              {content.paragraphs.map((paragraph, index) => (
                <p key={index} className="whitespace-pre-wrap">
                  {paragraph}
                </p>
              ))}
            </div>

            <p className="letter-hand mt-8 text-xl tracking-[0.08em] text-[var(--letter-ink)] sm:text-2xl">
              {content.signature}
            </p>
            <p className="mt-5 border-t border-dashed border-[#d9c8b3] pt-5 text-sm leading-7 text-[var(--letter-muted)]">
              {content.closing}
            </p>

            {accepted && anniversary ? (
              <div className="mx-auto mt-8 max-w-md border-t border-dashed border-[#d9c8b3] pt-6">
                {annivStage === "invite" ? (
                  <>
                    <p className="letter-hand text-[15px] tracking-[0.05em] text-[var(--letter-ink)]">
                      {anniversary.title}
                    </p>
                    <p className="mt-2 text-xs leading-6 text-[var(--letter-muted)]">
                      {anniversary.description}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setAnnivDate(todayLocalDate());
                          setAnnivStage("picking");
                        }}
                        className="letter-button-outline inline-flex min-h-11 items-center px-5 text-xs tracking-[0.08em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
                      >
                        {anniversary.setButton}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnnivStage("skipped")}
                        className="inline-flex min-h-11 items-center border-b border-transparent px-2 text-xs tracking-[0.06em] text-[var(--letter-muted)] transition-colors hover:border-[var(--letter-accent)]/40 hover:text-[var(--letter-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
                      >
                        {anniversary.skipButton}
                      </button>
                    </div>
                  </>
                ) : null}

                {annivStage === "picking" ? (
                  <div className="text-center">
                    <label
                      htmlFor="letter-anniversary-date"
                      className="block text-xs tracking-[0.08em] text-[var(--letter-muted)]"
                    >
                      {anniversary.pickerLabel}
                    </label>
                    <input
                      id="letter-anniversary-date"
                      type="date"
                      value={annivDate}
                      onChange={(event) => setAnnivDate(event.target.value)}
                      className="mt-2 min-h-12 w-full max-w-[230px] rounded-lg border border-[#d6c3ad] bg-[#fffdf8] px-3 text-center font-serif text-base text-[var(--letter-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
                    />
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={!annivDate}
                        onClick={() => {
                          if (annivDate) setAnnivStage("saved");
                        }}
                        className="letter-button-primary inline-flex min-h-11 items-center px-5 text-xs tracking-[0.08em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {anniversary.confirmButton}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnnivStage("skipped")}
                        className="inline-flex min-h-11 items-center border-b border-transparent px-2 text-xs tracking-[0.06em] text-[var(--letter-muted)] transition-colors hover:border-[var(--letter-accent)]/40 hover:text-[var(--letter-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
                      >
                        {anniversary.skipButton}
                      </button>
                    </div>
                  </div>
                ) : null}

                {annivStage === "saved" ? (
                  <div role="status" aria-live="polite">
                    <p className="letter-hand text-lg tracking-[0.06em] text-[var(--letter-ink)]">
                      {names.senderName} &amp; {names.recipientName}
                    </p>
                    <p className="mt-2 font-serif text-base tracking-[0.04em] text-[var(--letter-accent)]">
                      {formatChineseDate(annivDate)}
                    </p>
                    <p className="mt-2 text-xs leading-6 text-[var(--letter-muted)]">
                      {anniversary.blessing}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}

          </article>
        </LetterReveal>
      </div>
    </section>
  );
}