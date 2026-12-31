import type { LetterConfessionConfig, LetterImage } from "./letter-config";
import { LetterPhoto } from "./letter-lightbox";
import { LetterReveal } from "./letter-reveal";
import { formatLetterDate } from "./letter-utils";

/** 模块 04 · 有句话想告诉你：独立心意便笺，图片 02 竖图 + 坦白「我喜欢你」 */
export function LetterFeelingsSection({
  copy,
  image,
}: {
  copy: LetterConfessionConfig["copy"]["feelings"];
  image: LetterImage;
}) {
  const dateLabel = formatLetterDate(copy.date);
  return (
    <section
      id="feelings"
      aria-label="有句话想告诉你：我的心意便笺"
      className="letter-paper-bg relative py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1020px] px-4 sm:px-8">
        <LetterReveal>
          <div className="letter-paper-sheet relative border border-[#e0cfb9] bg-[#fffdf8] p-5 shadow-[0_32px_74px_-44px_rgba(81,70,61,0.55)] sm:p-8 lg:p-12">
            <span
              aria-hidden
              className="absolute top-6 right-6 hidden h-16 w-16 rotate-6 flex-col items-center justify-center rounded-full border border-dashed border-[var(--letter-accent)]/40 text-center text-[6px] leading-[1.4] tracking-[0.14em] text-[var(--letter-accent)]/70 sm:flex"
            >
              <span>PRIVATE</span>
              <span>NOTE</span>
              <span>· 03 ·</span>
            </span>

            <div className="grid items-center gap-9 md:grid-cols-[0.72fr_1.28fr] md:gap-11">
              <div className="mx-auto w-full max-w-[320px]">
                <LetterReveal>
                  <LetterPhoto
                    image={image}
                    frame="tape"
                    aspectClass="aspect-[3/4]"
                    sizes="(max-width: 768px) 80vw, 30vw"
                    className="md:rotate-[-1.4deg]"
                  />
                </LetterReveal>
                <LetterReveal delay={120}>
                  <div className="letter-note relative mx-auto mt-7 max-w-[280px] px-5 py-4 md:-rotate-[1deg]">
                    <p className="letter-hand text-center text-[15px] leading-7 text-[var(--letter-ink)]">
                      {copy.aside}
                    </p>
                  </div>
                </LetterReveal>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[10px] tracking-[0.24em] text-[var(--letter-accent)] sm:text-[11px]">
                    {copy.label}
                  </p>
                  {dateLabel ? (
                    <span className="letter-hand text-[11px] tracking-[0.08em] text-[var(--letter-muted)]">
                      {dateLabel}
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-4 font-serif text-[clamp(1.5rem,4vw,2.25rem)] leading-snug tracking-[0.02em] text-[var(--letter-ink)]">
                  {copy.title}
                </h2>

                <div className="mt-6 space-y-4 font-serif text-[15px] leading-[1.95] text-[var(--letter-ink)]/88 sm:text-base">
                  {copy.paragraphs.map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-wrap">
                      {paragraph}
                    </p>
                  ))}
                </div>

                <LetterReveal>
                  <p className="letter-hand letter-underline relative my-7 inline-block text-[clamp(2rem,5.2vw,2.9rem)] leading-tight tracking-[0.08em] text-[var(--letter-accent)]">
                    {copy.highlight}
                  </p>
                </LetterReveal>

                <div className="space-y-4 font-serif text-[15px] leading-[1.95] text-[var(--letter-ink)]/88 sm:text-base">
                  {copy.afterParagraphs.map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-wrap">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </LetterReveal>
      </div>
    </section>
  );
}
