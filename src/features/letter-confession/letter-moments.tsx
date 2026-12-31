import type { LetterConfessionConfig, LetterImage } from "./letter-config";
import { LetterPhoto } from "./letter-lightbox";
import { LetterReveal } from "./letter-reveal";

type MomentsImages = { park: LetterImage; seaside: LetterImage; starry: LetterImage };

/** 模块 03 · 那些让我心动的瞬间：错落照片夹页与手写回忆便签 */
export function LetterMomentsSection({
  copy,
  images,
  extraImages = [],
}: {
  copy: LetterConfessionConfig["copy"]["moments"];
  images: MomentsImages;
  extraImages?: LetterImage[];
}) {
  const visible = (image: LetterImage) =>
    image.show !== false && Boolean(image.src);
  const showPark = visible(images.park);
  const showSeaside = visible(images.seaside);
  const showStarry = visible(images.starry);
  const showExtras = extraImages.filter(visible);
  const allMomentImages = [images.park, images.seaside, images.starry, ...extraImages];
  const itemRows = (copy.items ?? [])
    .map((item, index) => ({ image: allMomentImages[index], paragraphs: item.paragraphs }))
    .filter(
      (row): row is { image: LetterImage; paragraphs: string[] } =>
        Boolean(row.image?.src.trim()),
    );

  if (itemRows.length > 0) {
    return (
      <section
        id="moments"
        aria-label="那些让我心动的瞬间"
        className="relative overflow-hidden border-y border-[#e5d6c2] bg-[var(--letter-paper-deep)] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-[1060px] px-5 sm:px-8">
          <LetterReveal className="max-w-2xl">
            <p className="text-[10px] tracking-[0.24em] text-[var(--letter-accent)] sm:text-[11px]">
              {copy.label}
            </p>
            <h2 className="mt-4 font-serif text-[clamp(1.55rem,4.2vw,2.35rem)] leading-snug tracking-[0.02em] text-[var(--letter-ink)]">
              {copy.title}
            </h2>
          </LetterReveal>

          <div className="mt-12 space-y-14 md:mt-16 md:space-y-20">
            {itemRows.map(({ image, paragraphs }, index) => (
              <div
                key={`${image.src}-${index}`}
                className="md:grid md:grid-cols-12 md:items-center md:gap-8"
              >
                <LetterReveal
                  className={`md:col-span-6 ${index % 2 === 1 ? "md:order-2" : ""}`}
                >
                  <LetterPhoto
                    image={image}
                    frame={index % 3 === 0 ? "tape" : index % 3 === 1 ? "paper" : "clip"}
                    aspectClass={index % 2 === 0 ? "aspect-[4/5]" : "aspect-[16/10]"}
                    sizes="(max-width: 768px) 100vw, 46vw"
                    className={`mx-auto max-w-[430px] ${
                      index % 2 === 0 ? "md:-rotate-[1.2deg]" : "md:rotate-[1.2deg]"
                    }`}
                  />
                </LetterReveal>
                {paragraphs.length > 0 ? (
                  <LetterReveal
                    delay={120}
                    className={`md:col-span-6 ${index % 2 === 1 ? "md:order-1" : ""}`}
                  >
                    <div
                      className={`letter-note relative mx-auto max-w-[420px] px-6 py-7 sm:px-8 ${
                        index % 2 === 0 ? "md:rotate-[0.9deg]" : "md:-rotate-[0.9deg]"
                      }`}
                    >
                      <span
                        aria-hidden
                        className="letter-tape -top-3 left-1/2 -translate-x-1/2 rotate-[2deg]"
                      />
                      <p className="text-[9px] tracking-[0.22em] text-[var(--letter-muted)]">
                        MOMENT {String(index + 1).padStart(2, "0")}
                      </p>
                      <div className="mt-3 space-y-3 text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
                        {paragraphs.map((paragraph, paragraphIndex) => (
                          <p
                            key={paragraphIndex}
                            className="letter-hand whitespace-pre-wrap"
                          >
                            {paragraph}
                          </p>
                        ))}
                      </div>
                    </div>
                  </LetterReveal>
                ) : null}
              </div>
            ))}
          </div>

          <LetterReveal className="mt-16 text-center sm:mt-20">
            <span
              aria-hidden
              className="mx-auto mb-5 block h-px w-10 bg-[var(--letter-accent)]/45"
            />
            <p className="letter-highlight mx-auto max-w-xl font-serif text-[16px] leading-8 text-[var(--letter-ink)] sm:text-lg">
              {copy.closing}
            </p>
          </LetterReveal>
        </div>
      </section>
    );
  }

  return (
    <section
      id="moments"
      aria-label="那些让我心动的瞬间"
      className="relative overflow-hidden border-y border-[#e5d6c2] bg-[var(--letter-paper-deep)] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1060px] px-5 sm:px-8">
        <LetterReveal className="max-w-2xl">
          <p className="text-[10px] tracking-[0.24em] text-[var(--letter-accent)] sm:text-[11px]">
            {copy.label}
          </p>
          <h2 className="mt-4 font-serif text-[clamp(1.55rem,4.2vw,2.35rem)] leading-snug tracking-[0.02em] text-[var(--letter-ink)]">
            {copy.title}
          </h2>
          <div className="mt-5 space-y-3 text-[15px] leading-8 text-[var(--letter-muted)]">
            {copy.intro.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </LetterReveal>

        <div className="mt-12 space-y-14 md:mt-6 md:space-y-0">
          {showPark ? (
          <div className="md:grid md:grid-cols-12 md:items-start md:gap-6">
            <LetterReveal className="md:col-span-5 md:col-start-1 md:pt-6">
              <LetterPhoto
                image={images.park}
                frame="tape"
                aspectClass="aspect-[3/4]"
                sizes="(max-width: 768px) 100vw, 38vw"
                className="mx-auto max-w-[360px] md:rotate-[-1.6deg]"
              />
            </LetterReveal>
            <LetterReveal
              delay={120}
              className="md:col-span-5 md:col-start-7 md:mt-36"
            >
              <div className="letter-note relative mx-auto max-w-[380px] px-6 py-7 md:rotate-[1.1deg]">
                <span aria-hidden className="letter-tape -top-3 left-8 -rotate-6" />
                <p className="text-[9px] tracking-[0.22em] text-[var(--letter-muted)]">
                  MOMENT 01 · 公园散步
                </p>
                {copy.captions.park?.trim() ? (
                  <p className="letter-hand mt-3 text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
                    {copy.captions.park}
                  </p>
                ) : null}
              </div>
            </LetterReveal>
          </div>
          ) : null}

          {/* 图片 09：便签偏左 + 横向照片偏右 */}
          {showSeaside ? (
          <div className="md:grid md:grid-cols-12 md:items-start md:gap-6">
            <LetterReveal
              delay={80}
              className="md:col-span-4 md:col-start-1 md:row-start-1 md:mt-28"
            >
              <div className="letter-note relative mx-auto max-w-[360px] px-6 py-7 md:-rotate-[1deg]">
                <span
                  aria-hidden
                  className="letter-tape right-8 -top-3 rotate-[5deg] bg-[#d9cbb6]/75"
                />
                <p className="text-[9px] tracking-[0.22em] text-[var(--letter-muted)]">
                  MOMENT 02 · 一起看海
                </p>
                {copy.captions.seaside?.trim() ? (
                  <p className="letter-hand mt-3 text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
                    {copy.captions.seaside}
                  </p>
                ) : null}
              </div>
            </LetterReveal>
            <LetterReveal className="order-first md:order-none md:col-span-6 md:col-start-7 md:row-start-1">
              <LetterPhoto
                image={images.seaside}
                frame="clip"
                aspectClass="aspect-[16/10]"
                sizes="(max-width: 768px) 100vw, 47vw"
                className="md:rotate-[1deg]"
              />
            </LetterReveal>
          </div>
          ) : null}

          {/* 图片 03：小幅照片卡 + 手写便签 */}
          {showStarry ? (
          <div className="md:grid md:grid-cols-12 md:items-start md:gap-6 md:pt-12">
            <LetterReveal className="md:col-span-4 md:col-start-2">
              <LetterPhoto
                image={images.starry}
                frame="stamp"
                caption="LATE NIGHT"
                aspectClass="aspect-[4/3]"
                sizes="(max-width: 768px) 100vw, 30vw"
                className="mx-auto max-w-[320px] md:rotate-[-1.8deg]"
              />
            </LetterReveal>
            <LetterReveal delay={120} className="md:col-span-5 md:col-start-7 md:mt-8">
              <div className="letter-note relative mx-auto max-w-[380px] px-6 py-7 md:rotate-[0.9deg]">
                <span
                  aria-hidden
                  className="letter-tape -top-3 left-1/2 -translate-x-1/2 rotate-[2deg] bg-[#cfd6c8]/80"
                />
                <p className="text-[9px] tracking-[0.22em] text-[var(--letter-muted)]">
                  NOTE TO MYSELF · 03
                </p>
                {copy.captions.starry?.trim() ? (
                  <p className="letter-hand mt-3 text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
                    {copy.captions.starry}
                  </p>
                ) : null}
              </div>
            </LetterReveal>
          </div>
          ) : null}

          {showExtras.length > 0 ? (
            <div className="mt-12 grid gap-10 sm:grid-cols-2 md:mt-16">
              {showExtras.map((image, index) => (
                <LetterReveal key={`${image.src}-${index}`} delay={index * 90}>
                  <div className="flex flex-col items-center gap-4">
                    <LetterPhoto
                      image={image}
                      frame={index % 2 === 0 ? "tape" : "paper"}
                      aspectClass="aspect-[4/3]"
                      sizes="(max-width: 640px) 100vw, 45vw"
                      className={`w-full max-w-[440px] ${index % 2 === 0 ? "md:rotate-[-1deg]" : "md:rotate-[1deg]"}`}
                    />
                    {image.caption?.trim() ? (
                      <div
                        className={`letter-note relative w-full max-w-[380px] px-6 py-5 ${index % 2 === 0 ? "md:rotate-[0.8deg]" : "md:-rotate-[0.8deg]"}`}
                      >
                        <span
                          aria-hidden
                          className="letter-tape -top-3 left-1/2 -translate-x-1/2 rotate-[2deg]"
                        />
                        <p className="text-[9px] tracking-[0.22em] text-[var(--letter-muted)]">
                          MOMENT {String(index + 4).padStart(2, "0")}
                        </p>
                        <p className="letter-hand mt-2 text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
                          {image.caption.trim()}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </LetterReveal>
              ))}
            </div>
          ) : null}
        </div>

        <LetterReveal className="mt-16 text-center sm:mt-20">
          <span aria-hidden className="mx-auto mb-5 block h-px w-10 bg-[var(--letter-accent)]/45" />
          <p className="letter-highlight mx-auto max-w-xl font-serif text-[16px] leading-8 text-[var(--letter-ink)] sm:text-lg">
            {copy.closing}
          </p>
        </LetterReveal>
      </div>
    </section>
  );
}
