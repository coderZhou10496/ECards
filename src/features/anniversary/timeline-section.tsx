import { Heart } from "lucide-react";
import type { AnniversaryConfig } from "./anniversary-config";
import { formatDotDate, sortAnniversaryDates } from "./anniversary-utils";
import { parseDateOnly } from "@/lib/love-days";
import { LightboxImage } from "./image-lightbox";
import { SectionHeading } from "./section-heading";

/** 06 重要的日子：居中时间轴（手机端左侧轨道），未配置日期不显示日期 */
export function TimelineSection({ config }: { config: AnniversaryConfig }) {
  const items = sortAnniversaryDates(config.dates.items);
  if (items.length === 0) return null;

  return (
    <section id="dates" aria-label="重要的日子" className="bg-[#fbf6ee]">
      <div className="mx-auto max-w-5xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeading
          eyebrow={config.dates.chapterMark ?? "CHAPTER 06 · SPECIAL DAYS"}
          index="06"
          title={config.dates.title}
          intro={config.dates.intro}
          align="center"
        />

        <ol className="relative mx-auto mt-12 max-w-4xl sm:mt-20">
          <div
            aria-hidden
            className="absolute top-2 bottom-4 left-[11px] w-px bg-gradient-to-b from-[#d9bfa6]/50 via-[#cfa98f] to-[#d9bfa6]/30 sm:left-1/2 sm:-translate-x-1/2"
          />

          {items.map((item, index) => {
            const isLeft = index % 2 === 0;
            const hasDate = Boolean(item.date && parseDateOnly(item.date));
            const imageMaxWidth =
              item.ratio === "portrait" ? "max-w-[11.5rem]" : "max-w-[20rem]";

            return (
              <li
                key={`${item.title}-${index}`}
                className="relative pb-12 pl-10 last:pb-0 sm:grid sm:grid-cols-2 sm:gap-x-14 sm:pb-16 sm:pl-0"
              >
                <span
                  aria-hidden
                  className="absolute top-1.5 left-0 z-10 grid h-6 w-6 place-items-center rounded-full border border-[#e2cdb9] bg-[#fffaf2] text-[#b26f63] shadow-[0_4px_12px_-6px_rgba(80,50,35,0.45)] sm:left-1/2 sm:-translate-x-1/2"
                >
                  <Heart className="h-2.5 w-2.5 fill-current" />
                </span>

                <div
                  className={`${
                    isLeft ? "sm:col-start-1 sm:pr-1 sm:text-right" : "sm:col-start-2 sm:pl-1"
                  }`}
                >
                  {item.showImage !== false && item.image ? (
                    <div
                      className={`mx-auto rounded-[1.45rem] bg-[#fffaf2] p-2 shadow-[0_20px_48px_-34px_rgba(75,50,32,0.55)] ring-1 ring-[#e8d9c6]/80 sm:mx-0 ${imageMaxWidth} ${
                        isLeft ? "sm:ml-auto" : "sm:mr-auto"
                      }`}
                    >
                      <LightboxImage
                        src={item.image}
                        alt={item.title}
                        caption={item.description}
                        ratio={item.ratio}
                        sizes="(max-width: 640px) 50vw, 280px"
                        className="rounded-[1.15rem]"
                      />
                    </div>
                  ) : null}

                  {hasDate && item.date ? (
                    <p
                      className={`mt-4 flex items-center gap-2 text-[11px] tracking-[0.14em] text-[#a36f58] tabular-nums ${
                        isLeft ? "sm:justify-end" : ""
                      }`}
                    >
                      <span>{formatDotDate(item.date)}</span>
                    </p>
                  ) : null}
                  <h3 className="mt-1.5 font-serif text-lg font-medium tracking-[0.04em] text-[#332921] sm:text-xl">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 font-serif text-[13px] leading-6 text-[#6e5b4c] sm:text-sm sm:leading-7">
                    {item.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
