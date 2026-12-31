import type { LetterConfessionConfig, LetterImage } from "./letter-config";
import { LetterPhoto } from "./letter-lightbox";
import { LetterReveal } from "./letter-reveal";

type PreparationImages = { preparation: LetterImage; bouquet: LetterImage; garden: LetterImage };

/** 模块 06 · 为今天做的准备：三张不同尺寸的信件附页照片与小便签 */
export function LetterPreparationSection({
  copy,
  images,
}: {
  copy: LetterConfessionConfig["copy"]["preparation"];
  images: PreparationImages;
}) {
  // 告白准备按照客户实际上传的照片显示，每张照片对应一段准备文案
  const visible = (image: LetterImage) => Boolean(image.src.trim());
  const showPreparation = visible(images.preparation);
  const showBouquet = visible(images.bouquet);
  const showGarden = visible(images.garden);
  return (
    <section
      id="preparation"
      aria-label="为今天做的准备：告白准备附页"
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
          <p className="mt-5 text-[15px] leading-8 text-[var(--letter-muted)]">{copy.intro}</p>
        </LetterReveal>

        <div className="mt-12 space-y-14 md:mt-16 md:space-y-20">
          {/* 图片 04：横向照片 + 小便签 */}
          {showPreparation ? (
          <div className="md:grid md:grid-cols-12 md:items-center md:gap-6">
            <LetterReveal className="md:col-span-7">
              <LetterPhoto
                image={images.preparation}
                frame="clip"
                aspectClass="aspect-[16/10]"
                sizes="(max-width: 768px) 100vw, 56vw"
                className="md:rotate-[-1deg]"
              />
            </LetterReveal>
            <LetterReveal delay={120} className="md:col-span-4 md:col-start-9">
              <div className="letter-note relative mx-auto mt-7 max-w-[340px] px-6 py-6 md:mt-12 md:rotate-[1.4deg]">
                <span aria-hidden className="letter-tape -top-3 left-7 -rotate-6" />
                <p className="text-[9px] tracking-[0.22em] text-[var(--letter-muted)]">
                  ENCLOSURE 01 · 准备
                </p>
                {copy.captions.preparation?.trim() ? (
                  <p className="letter-hand mt-3 whitespace-pre-wrap text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
                    {copy.captions.preparation}
                  </p>
                ) : null}
              </div>
            </LetterReveal>
          </div>
          ) : null}

          {/* 图片 05：方形照片 + 较长便签 */}
          {showBouquet ? (
          <div className="md:grid md:grid-cols-12 md:items-center md:gap-6">
            <LetterReveal className="order-first md:order-none md:col-span-5 md:col-start-1 md:row-start-1 md:pt-10">
              <div className="letter-note relative mx-auto max-w-[390px] px-6 py-7 md:-rotate-[1.1deg]">
                <span
                  aria-hidden
                  className="letter-tape right-8 -top-3 rotate-[5deg] bg-[#d7c5cf]/75"
                />
                <p className="text-[9px] tracking-[0.22em] text-[var(--letter-muted)]">
                  ENCLOSURE 02 · 一束花
                </p>
                {copy.captions.bouquet?.trim() ? (
                  <p className="letter-hand mt-3 whitespace-pre-wrap text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
                    {copy.captions.bouquet}
                  </p>
                ) : null}
              </div>
            </LetterReveal>
            <LetterReveal className="md:col-span-5 md:col-start-8 md:row-start-1">
              <LetterPhoto
                image={images.bouquet}
                frame="stamp"
                caption="JUST FOR YOU"
                aspectClass="aspect-square"
                sizes="(max-width: 768px) 100vw, 38vw"
                className="mx-auto max-w-[390px] md:rotate-[1.5deg]"
              />
            </LetterReveal>
          </div>
          ) : null}

          {/* 图片 10：横向环境照片 + 收束便签 */}
          {showGarden ? (
          <div className="md:grid md:grid-cols-12 md:items-end md:gap-6">
            <LetterReveal className="md:col-span-8 md:col-start-1">
              <LetterPhoto
                image={images.garden}
                frame="tape"
                aspectClass="aspect-[16/10]"
                sizes="(max-width: 768px) 100vw, 64vw"
                className="md:rotate-[0.7deg]"
              />
            </LetterReveal>
            <LetterReveal delay={120} className="md:col-span-4 md:col-start-9 md:pb-8">
              <div className="letter-note relative mx-auto mt-7 max-w-[340px] px-6 py-6 md:mt-0 md:-rotate-[1.2deg]">
                <span
                  aria-hidden
                  className="letter-tape left-1/2 -top-3 -translate-x-1/2 rotate-[3deg] bg-[#cfd6c8]/80"
                />
                <p className="text-[9px] tracking-[0.22em] text-[var(--letter-muted)]">
                  ENCLOSURE 03 · 只为了这一刻
                </p>
                {copy.captions.garden?.trim() ? (
                  <p className="letter-hand mt-3 whitespace-pre-wrap text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
                    {copy.captions.garden}
                  </p>
                ) : null}
              </div>
            </LetterReveal>
          </div>
          ) : null}
        </div>

        <LetterReveal className="mt-16 text-center sm:mt-20">
          <p className="letter-highlight mx-auto max-w-2xl font-serif text-[16px] leading-8 text-[var(--letter-ink)] sm:text-[17px]">
            {copy.closing}
          </p>
          <a
            href="#confession"
            className="letter-button-outline mt-6 inline-flex min-h-12 items-center gap-2 px-6 text-sm tracking-[0.1em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--letter-accent)]"
          >
            {copy.continueButton}
            <span aria-hidden>↓</span>
          </a>
        </LetterReveal>
      </div>
    </section>
  );
}