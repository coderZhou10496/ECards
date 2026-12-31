import { CalendarHeart, Heart, Sparkles } from "lucide-react";
import type { AnniversaryConfig } from "./anniversary-config";
import type { AnniversarySummary } from "./anniversary-utils";
import { formatDotDate } from "./anniversary-utils";
import { LightboxImage } from "./image-lightbox";
import { SectionHeading } from "./section-heading";

/** 07 恋爱纪念日：动态相爱天数、周年日期、纪念文案与主视觉 */
export function AnniversarySection({
  config,
  summary,
}: {
  config: AnniversaryConfig;
  summary: AnniversarySummary;
}) {
  const { anniversary, couple } = config;
  const hasMainImage = anniversary.showMainImage !== false && Boolean(anniversary.mainImage);
  const hasSecondaryImage =
    anniversary.showSecondaryImage !== false && Boolean(anniversary.secondaryImage);
  const hasAnniversaryImages = hasMainImage || hasSecondaryImage;
  const bodyParagraphs = anniversary.body
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <section
      id="anniversary"
      aria-label="恋爱纪念日"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#f3e6d6_0%,#f8ede1_42%,#fdf7ef_100%)]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(214,158,141,0.28),transparent_68%)] blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 -left-28 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(214,177,126,0.24),transparent_68%)] blur-2xl"
      />

      <div className="relative mx-auto max-w-4xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeading
          eyebrow={anniversary.chapterMark ?? "CHAPTER 07 · OUR ANNIVERSARY"}
          index="07"
          title={anniversary.title}
          align="center"
        />

        {hasAnniversaryImages ? (
          <div className="mx-auto mt-11 flex max-w-sm items-start justify-center gap-3 sm:mt-14 sm:max-w-md sm:gap-5">
            {hasMainImage ? (
              <figure
                className={`${
                  hasSecondaryImage ? "w-[57%]" : "w-[72%] sm:w-[60%]"
                } -rotate-[1.8deg]`}
              >
                <div className="rounded-[1.5rem] bg-[#fffaf2] p-2 shadow-[0_28px_60px_-34px_rgba(75,45,30,0.55)] ring-1 ring-[#e6d3bd]">
                  <LightboxImage
                    src={anniversary.mainImage}
                    alt={`${couple.maleName}与${couple.femaleName}的恋爱周年纪念`}
                    caption={anniversary.mainCaption ?? "恋爱周年纪念日 · 每一年都重新心动"}
                    ratio="portrait"
                    sizes="(max-width: 640px) 56vw, 260px"
                    className="rounded-[1.15rem]"
                  />
                </div>
              </figure>
            ) : null}
            {hasSecondaryImage ? (
              <figure className="mt-12 w-[39%] rotate-[2.2deg]">
                <div className="rounded-[1.35rem] bg-[#fffaf2] p-1.5 shadow-[0_22px_48px_-30px_rgba(75,45,30,0.5)] ring-1 ring-[#e6d3bd]">
                  <LightboxImage
                    src={anniversary.secondaryImage}
                    alt="纪念日交换礼物的温暖瞬间"
                    caption={anniversary.secondaryCaption ?? "纪念日交换礼物 · 心意藏在细节里"}
                    ratio="portrait"
                    sizes="(max-width: 640px) 38vw, 180px"
                    className="rounded-[1.05rem]"
                  />
                </div>
              </figure>
            ) : null}
          </div>
        ) : null}

        <div className="mt-12 text-center sm:mt-16">
          {summary.started ? (
            <>
              <p className="flex items-center justify-center gap-2 font-serif text-xs tracking-[0.28em] text-[#9a6b58]">
                <Heart aria-hidden className="h-3 w-3 fill-current" />
                我们相爱的第
                <Heart aria-hidden className="h-3 w-3 fill-current" />
              </p>
              <p className="mt-2 flex items-baseline justify-center gap-2 text-[#8f534c]">
                <span className="anniversary-fade-up font-serif text-[4.9rem] leading-none font-medium tracking-tight tabular-nums sm:text-[6.8rem]">
                  {summary.days}
                </span>
                <span className="font-serif text-lg text-[#9a6b58] sm:text-xl">天</span>
              </p>
              {summary.isAnniversaryDay ? (
                <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#d7b49c]/80 bg-[#fff7ec]/85 px-4 py-1.5 text-[11px] tracking-[0.14em] text-[#925f50] shadow-sm">
                  <Sparkles aria-hidden className="h-3 w-3" />
                  今天是我们的{summary.anniversaryLabel}
                </p>
              ) : null}
            </>
          ) : (
            <div className="mx-auto max-w-md rounded-2xl border border-[#e3d0bc] bg-[#fffaf2]/75 px-5 py-6">
              <CalendarHeart aria-hidden className="mx-auto h-5 w-5 text-[#a87060]" />
              <p className="mt-3 font-serif text-base leading-7 text-[#5d4c3e]">
                我们的故事即将开始，
                <br />
                从约好的那一天起，每一天都值得期待。
              </p>
            </div>
          )}
        </div>

        <dl className="mx-auto mt-10 grid max-w-2xl gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e5d2be]/80 bg-[#fffaf3]/75 px-4 py-4 text-center backdrop-blur-sm">
            <dt className="text-[10px] tracking-[0.2em] text-[#9a7d69]">恋爱开始</dt>
            <dd className="mt-1.5 font-serif text-sm text-[#5a4336] tabular-nums">
              {formatDotDate(couple.relationshipStartDate)}
            </dd>
          </div>
          <div className="rounded-2xl border border-[#e5d2be]/80 bg-[#fffaf3]/75 px-4 py-4 text-center backdrop-blur-sm">
            <dt className="text-[10px] tracking-[0.2em] text-[#9a7d69]">
              {summary.anniversaryLabel}
            </dt>
            <dd className="mt-1.5 font-serif text-sm text-[#5a4336] tabular-nums">
              {summary.anniversaryDate ? formatDotDate(summary.anniversaryDate) : "—"}
            </dd>
          </div>
          <div className="rounded-2xl border border-[#e5d2be]/80 bg-[#fffaf3]/75 px-4 py-4 text-center backdrop-blur-sm">
            <dt className="text-[10px] tracking-[0.2em] text-[#9a7d69]">相爱天数</dt>
            <dd className="mt-1.5 font-serif text-sm text-[#5a4336] tabular-nums">
              {summary.started ? `${summary.days} 天` : "—"}
            </dd>
          </div>
        </dl>

        <div className="mx-auto mt-12 max-w-2xl space-y-5 text-center font-serif text-[15px] leading-8 text-[#5b4639] sm:text-base sm:leading-9">
          {bodyParagraphs.map((paragraph, index) => (
            <p key={`${index}-${paragraph.slice(0, 12)}`} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
