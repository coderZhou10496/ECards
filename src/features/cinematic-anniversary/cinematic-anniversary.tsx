import type { AnniversarySummary } from "@/features/anniversary/anniversary-utils";
import { parseDateOnly } from "@/lib/love-days";
import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicImage } from "./cinematic-lightbox";
import { CinematicReveal } from "./cinematic-reveal";
import { formatDotDate, splitParagraphs } from "./cinematic-utils";

/** 周年特辑 · 此刻：大号动态相爱天数 + 恋爱开始日期与所选纪念日日期 + 主辅剧照 */
export function CinematicAnniversarySection({
  config,
  summary,
  today,
}: {
  config: CinematicAnniversaryConfig;
  summary: AnniversarySummary;
  today: string;
}) {
  const { anniversary, couple } = config;
  const paragraphs = splitParagraphs(anniversary.body);
  const hasMainImage =
    anniversary.showMainImage !== false && Boolean(anniversary.mainImage);
  const hasSecondaryImage =
    anniversary.showSecondaryImage !== false && Boolean(anniversary.secondaryImage);
  const hasAnniversaryImages = hasMainImage || hasSecondaryImage;
  const todayYear = parseDateOnly(today)?.year ?? new Date().getFullYear();
  const startLabel = formatDotDate(couple.relationshipStartDate);

  return (
    <section
      id="anniversary"
      aria-label="周年特辑：此刻"
      className="relative overflow-hidden bg-[#0c0909]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_35%,rgba(112,36,44,0.3)_0%,transparent_60%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#c9a875]/35 to-transparent"
      />
      <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-12 lg:items-center lg:gap-16">
          <div className={hasAnniversaryImages ? "lg:col-span-6" : "lg:col-span-12"}>
            <CinematicReveal>
              <p className="flex items-center gap-3 text-[10px] tracking-[0.3em] text-[#d6bd97]/85 uppercase sm:text-[11px]">
                <span aria-hidden className="cinematic-accent-bg h-px w-8 shrink-0 opacity-70" />
                {anniversary.chapterMark} · {todayYear}
              </p>
              <h2 className="mt-5 text-balance font-serif text-[1.75rem] leading-[1.35] font-medium tracking-[0.03em] text-[#f7efe5] sm:text-4xl lg:text-[2.7rem]">
                {anniversary.title}
              </h2>

              <div className="mt-8 border-y border-[#392c26] py-7">
                {summary.started ? (
                  <>
                    <p className="text-[9px] tracking-[0.32em] text-[#b39a7c] uppercase sm:text-[10px]">
                      DAYS TOGETHER
                    </p>
                    <p className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-serif text-base tracking-[0.16em] text-[#e9dfd2] sm:text-lg">
                        相爱第
                      </span>
                      <span className="cinematic-accent-text font-serif text-[4.3rem] leading-none font-light tracking-[0.02em] tabular-nums drop-shadow-[0_0_32px_rgba(201,168,117,0.22)] sm:text-[5.4rem] lg:text-[6rem]">
                        {summary.days}
                      </span>
                      <span className="font-serif text-base tracking-[0.16em] text-[#e9dfd2] sm:text-lg">
                        天
                      </span>
                    </p>
                    <p className="mt-4 text-[12px] leading-6 tracking-[0.05em] text-[#cdbfae] sm:text-[13px]">
                      从 {startLabel} 开始，每一天都有意义
                    </p>
                    {summary.isAnniversaryDay ? (
                      <p className="cinematic-accent-border mt-3 inline-flex items-center border px-3 py-1 text-[10px] tracking-[0.16em] text-[#e8d5b6]">
                        今天是我们的{summary.anniversaryLabel}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <div>
                    <p className="text-[9px] tracking-[0.32em] text-[#b39a7c] uppercase sm:text-[10px]">
                      OUR STORY IS ABOUT TO BEGIN
                    </p>
                    <p className="mt-3 font-serif text-2xl tracking-[0.06em] text-[#f3e9dc]">
                      故事即将开始
                    </p>
                    <p className="mt-3 text-[12px] leading-6 text-[#cdbfae] sm:text-[13px]">
                      从 {startLabel} 开始，属于你们的电影就会正式放映。
                    </p>
                  </div>
                )}
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-3.5 sm:gap-4">
                <div className="border border-[#322721] bg-[#12100f]/70 px-4 py-3.5">
                  <dt className="text-[9px] tracking-[0.24em] text-[#9f8a75] uppercase">
                    恋爱开始
                  </dt>
                  <dd className="mt-2 font-serif text-[15px] tracking-[0.06em] text-[#f0e5d6] tabular-nums sm:text-base">
                    {startLabel}
                  </dd>
                </div>
                <div className="border border-[#322721] bg-[#12100f]/70 px-4 py-3.5">
                  <dt className="text-[9px] tracking-[0.24em] text-[#9f8a75] uppercase">
                    {summary.anniversaryLabel}
                  </dt>
                  <dd className="mt-2 font-serif text-[15px] tracking-[0.06em] text-[#f0e5d6] tabular-nums sm:text-base">
                    {summary.anniversaryDate ? formatDotDate(summary.anniversaryDate) : "—"}
                  </dd>
                </div>
              </dl>

              <div className="mt-8 space-y-4">
                {paragraphs.map((paragraph, index) => (
                  <p
                    key={`${index}-${paragraph.slice(0, 8)}`}
                    className="max-w-2xl font-serif text-[14px] leading-8 text-[#d9cdbf] sm:text-[15px] sm:leading-9"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </CinematicReveal>
          </div>

          {hasAnniversaryImages ? (
            <div className="lg:col-span-6">
              <CinematicReveal
                className="relative mx-auto w-full max-w-[430px] lg:max-w-none"
                delay={120}
              >
                <div className="grid grid-cols-12 items-end gap-3 sm:gap-4">
                  {hasMainImage ? (
                    <div className={hasSecondaryImage ? "col-span-8" : "col-span-10 mx-auto"}>
                      <div className="border border-[#3a2d27] bg-[#141110] p-2 shadow-[0_36px_80px_-38px_rgba(0,0,0,0.95)]">
                        <CinematicImage
                          src={anniversary.mainImage}
                          alt="恋爱周年纪念日"
                          caption={
                            anniversary.mainCaption ?? "恋爱周年纪念日 · 每一年都重新心动"
                          }
                          ratio={anniversary.mainRatio}
                          sizes="(max-width: 1024px) 60vw, 380px"
                        />
                      </div>
                    </div>
                  ) : null}
                  {hasSecondaryImage ? (
                    <div className="col-span-4 pb-10 sm:pb-14">
                      <div className="border border-[#3a2d27] bg-[#141110] p-1.5 shadow-[0_28px_60px_-30px_rgba(0,0,0,0.95)]">
                        <CinematicImage
                          src={anniversary.secondaryImage}
                          alt="纪念日交换礼物"
                          caption={
                            anniversary.secondaryCaption ?? "纪念日交换礼物 · 心意藏在细节里"
                          }
                          ratio={anniversary.secondaryRatio}
                          sizes="(max-width: 1024px) 30vw, 190px"
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
                <p className="mt-4 text-center text-[9px] tracking-[0.3em] text-[#9b8570] uppercase">
                  OUR ANNIVERSARY · {todayYear}
                </p>
              </CinematicReveal>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
