import type { LetterConfessionConfig, LetterImage } from "./letter-config";
import { LetterPhoto } from "./letter-lightbox";
import { LetterReveal } from "./letter-reveal";
import { formatLetterDate } from "./letter-utils";

/** 模块 02 · 写给你的开场：第一页信纸，故事从一次相遇开始 */
export function LetterOpeningSection({
  copy,
  image,
  extraImage,
}: {
  copy: LetterConfessionConfig["copy"]["opening"];
  image: LetterImage;
  extraImage?: LetterImage;
}) {
  const dateLabel = formatLetterDate(copy.date);
  const photos = [image, ...(extraImage ? [extraImage] : [])].filter(
    (photo) => photo.show !== false && Boolean(photo.src),
  );
  return (
    <section id="opening" aria-label="写给你的开场" className="letter-paper-bg relative py-16 sm:py-24">
      <div className="mx-auto max-w-[1020px] px-4 sm:px-8">
        <LetterReveal>
          <article className="letter-paper-sheet relative border border-[#e2d2bd] bg-[#fffdf8] px-5 py-9 shadow-[0_30px_70px_-42px_rgba(81,70,61,0.5)] sm:px-10 sm:py-12 lg:px-16 lg:py-14">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#d9c8b3] pb-5">
              <p className="text-[10px] tracking-[0.24em] text-[var(--letter-accent)] sm:text-[11px]">
                {copy.label}
              </p>
              {dateLabel ? (
                <span className="letter-hand inline-block -rotate-2 rounded-sm border border-dashed border-[var(--letter-accent)]/45 px-2.5 py-1 text-[11px] tracking-[0.1em] text-[var(--letter-accent)]/85">
                  {dateLabel}
                </span>
              ) : null}
            </div>

            <h2 className="mt-7 max-w-3xl font-serif text-[clamp(1.55rem,4.2vw,2.35rem)] leading-snug tracking-[0.02em] text-[var(--letter-ink)]">
              {copy.title}
            </h2>

            <div className="mt-8 grid items-center gap-8 md:grid-cols-[0.98fr_1.02fr] md:gap-10">
              <LetterReveal>
                {photos.length > 1 ? (
                  <div className="grid gap-5 sm:grid-cols-2">
                    {photos.map((photo, index) => (
                      <LetterPhoto
                        key={`${photo.src}-${index}`}
                        image={photo}
                        frame={index === 0 ? "tape" : "paper"}
                        aspectClass="aspect-[4/5]"
                        sizes="(max-width: 640px) 50vw, 23vw"
                        className={index === 0 ? "sm:rotate-[-1.2deg]" : "sm:rotate-[1.2deg]"}
                      />
                    ))}
                  </div>
                ) : photos[0] ? (
                  <LetterPhoto
                    image={photos[0]}
                    frame="tape"
                    aspectClass="aspect-[16/10]"
                    sizes="(max-width: 768px) 100vw, 46vw"
                    className="md:rotate-[-1.2deg]"
                  />
                ) : null}
              </LetterReveal>
              <div className="space-y-4 font-serif text-[15px] leading-[2] text-[var(--letter-ink)]/90 sm:text-base">
                {copy.paragraphs.map((paragraph, index) => (
                  <p key={`${index}-${paragraph.slice(0, 8)}`} className="whitespace-pre-wrap">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            <div className="mt-9 border-t border-dashed border-[#d9c8b3] pt-7">
              <p className="letter-highlight mx-auto max-w-2xl text-center font-serif text-[15px] leading-8 tracking-[0.03em] text-[var(--letter-ink)] sm:text-[17px]">
                {copy.highlight}
              </p>
              <p className="mt-7 text-center text-[9px] tracking-[0.28em] text-[var(--letter-muted)] sm:text-[10px]">
                {copy.footer}
              </p>
            </div>
          </article>
        </LetterReveal>
      </div>
    </section>
  );
}
