import { parseDateOnly } from "@/lib/love-days";
import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicChapterHeading } from "./cinematic-heading";
import { CinematicImage } from "./cinematic-lightbox";
import { CinematicReveal } from "./cinematic-reveal";
import { formatDotDate, sortCinematicMilestones } from "./cinematic-utils";

/** 特别篇：重要时刻（桌面左右交错时间轴，手机单侧纵向；只展示已配置日期） */
export function CinematicMilestonesSection({ config }: { config: CinematicAnniversaryConfig }) {
  const items = sortCinematicMilestones(config.milestones.items);
  if (items.length === 0) return null;

  return (
    <section
      id="milestones"
      aria-label="特别篇：重要时刻"
      className="relative overflow-hidden bg-[#090808]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_0%,rgba(99,29,36,0.1)_45%,rgba(0,0,0,0)_100%)]"
      />
      <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        <CinematicChapterHeading
          mark={config.milestones.chapterMark}
          title={config.milestones.title}
          intro={config.milestones.intro}
          align="center"
        />

        <ol className="relative mx-auto mt-14 max-w-5xl sm:mt-20">
          <span
            aria-hidden
            className="absolute top-2 bottom-4 left-[5px] w-px bg-gradient-to-b from-transparent via-[#c9a875]/45 to-transparent lg:left-1/2 lg:-translate-x-1/2"
          />

          {items.map((item, index) => {
            const isLeft = index % 2 === 0;
            const hasDate = Boolean(item.date && parseDateOnly(item.date));
            const widthClass = item.ratio === "portrait" ? "max-w-[185px]" : "max-w-[330px]";
            const showImage = item.showImage !== false && Boolean(item.image);
            return (
              <li
                key={`${item.title}-${index}`}
                className="relative pb-14 pl-9 last:pb-0 sm:pb-16 lg:grid lg:grid-cols-2 lg:gap-x-16 lg:pb-20 lg:pl-0"
              >
                <span
                  aria-hidden
                  className="cinematic-accent-border absolute top-1.5 left-0 z-10 block h-2.5 w-2.5 rotate-45 border bg-[#0b0a0a] lg:left-1/2 lg:-translate-x-1/2"
                />

                <CinematicReveal
                  className={
                    isLeft
                      ? "lg:col-start-1 lg:pr-4 lg:text-right"
                      : "lg:col-start-2 lg:pl-4"
                  }
                >
                  {showImage ? (
                    <div
                      className={`mx-auto w-full ${widthClass} border border-[#302622] bg-[#141110] p-2 ${
                        isLeft ? "lg:mr-0 lg:ml-auto" : "lg:mr-auto lg:ml-0"
                      }`}
                    >
                      <CinematicImage
                        src={item.image}
                        alt={item.title}
                        caption={item.description}
                        ratio={item.ratio}
                        sizes={
                          item.ratio === "portrait"
                            ? "(max-width: 1024px) 50vw, 185px"
                            : "(max-width: 1024px) 70vw, 330px"
                        }
                      />
                    </div>
                  ) : null}

                  <div className={`mt-4 ${isLeft ? "lg:text-right" : ""}`}>
                    <p className="text-[9px] tracking-[0.28em] text-[#9c8672] uppercase">
                      MILESTONE {String(index + 1).padStart(2, "0")}
                    </p>
                    {hasDate && item.date ? (
                      <p className="cinematic-accent-text mt-1.5 text-[11px] tracking-[0.22em] tabular-nums">
                        {formatDotDate(item.date)}
                      </p>
                    ) : null}
                    <h3 className="mt-2 font-serif text-xl font-medium tracking-[0.04em] text-[#f3e9dc] sm:text-2xl">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-pretty font-serif text-[13.5px] leading-7 text-[#c5b7a8] sm:text-[14.5px] sm:leading-8">
                      {item.description}
                    </p>
                  </div>
                </CinematicReveal>
              </li>
            );
          })}
        </ol>

        {config.milestones.closing ? (
          <CinematicReveal className="mx-auto mt-14 max-w-xl text-center sm:mt-16">
            <span aria-hidden className="cinematic-accent-bg mx-auto block h-px w-10 opacity-60" />
            <p className="mt-5 font-serif text-[15px] leading-8 tracking-[0.06em] text-[#d8c3a4] sm:text-base">
              “{config.milestones.closing}”
            </p>
          </CinematicReveal>
        ) : null}
      </div>
    </section>
  );
}
