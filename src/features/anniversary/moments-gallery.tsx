import { MapPin } from "lucide-react";
import type { AnniversaryConfig } from "./anniversary-config";
import { formatDotDate } from "./anniversary-utils";
import { LightboxImage } from "./image-lightbox";
import { SectionHeading } from "./section-heading";

const DAILY_SIZES = "(max-width: 640px) 100vw, 46vw";
const TRAVEL_LAYOUT = [
  "sm:col-span-7",
  "sm:col-span-5 sm:mt-16",
  "sm:col-span-4 sm:col-start-2",
  "sm:col-span-7 sm:col-start-6 sm:mt-20",
  "sm:col-span-7",
  "sm:col-span-4 sm:col-start-9 sm:mt-10",
];

/** 03 平凡日常：错落双列杂志拼贴，手机端单列 */
export function DailyMomentsSection({ config }: { config: AnniversaryConfig }) {
  const items = config.daily.items.filter((item) => item.enabled !== false);
  if (items.length === 0) return null;

  return (
    <section id="daily" aria-label="平凡日常" className="bg-[#f5eee3]">
      <div className="mx-auto max-w-5xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeading
          eyebrow={config.daily.chapterMark ?? "CHAPTER 03 · DAILY MOMENTS"}
          index="03"
          title={config.daily.title}
          intro={config.daily.intro}
        />

        <div className="mt-12 columns-1 gap-x-8 sm:mt-16 sm:columns-2 sm:gap-x-10">
          {items.map((item, index) => (
            <figure
              key={`${item.image}-${index}`}
              className="mb-9 break-inside-avoid sm:mb-12"
            >
              {item.showImage !== false && item.image ? (
                <div className="rounded-[1.55rem] bg-[#fffaf2] p-2 shadow-[0_22px_52px_-34px_rgba(75,50,32,0.55)] ring-1 ring-[#e8d9c6]/80">
                  <LightboxImage
                    src={item.image}
                    alt={item.caption}
                    caption={item.caption}
                    ratio={item.ratio}
                    sizes={DAILY_SIZES}
                    className="rounded-[1.22rem]"
                  />
                </div>
              ) : null}
              <figcaption className="mt-3.5 flex items-start gap-2.5 px-1">
                <span className="mt-[3px] font-serif text-[11px] tracking-[0.12em] text-[#b4866d] tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="font-serif text-[13px] leading-6 text-[#5d4c3e] sm:text-sm sm:leading-7">
                  {item.caption}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/** 04 浪漫约会：横向画廊，手机可滑动，图片可放大 */
export function DatingSection({ config }: { config: AnniversaryConfig }) {
  const items = config.dating.items.filter((item) => item.enabled !== false);
  if (items.length === 0) return null;

  return (
    <section id="dating" aria-label="浪漫约会" className="bg-[#fbf6ee]">
      <div className="mx-auto max-w-5xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="flex items-end justify-between gap-4">
          <SectionHeading
            eyebrow={config.dating.chapterMark ?? "CHAPTER 04 · DATES"}
            index="04"
            title={config.dating.title}
            intro={config.dating.intro}
          />
        </div>

        <p className="mt-6 text-[11px] tracking-[0.14em] text-[#9b806b] sm:hidden">
          {config.dating.swipeHint ?? "← 左右滑动，收下每一次心动 →"}
        </p>

        <div
          className="no-scrollbar -mx-5 mt-9 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:mx-0 sm:gap-6 sm:px-0"
          role="list"
          aria-label="约会照片横向画廊"
        >
          {items.map((item, index) => (
            <figure
              key={`${item.image}-${index}`}
              role="listitem"
              className={`shrink-0 snap-center ${
                item.ratio === "portrait"
                  ? "w-[68vw] sm:w-[31%]"
                  : "w-[84vw] sm:w-[44%]"
              }`}
            >
              {item.showImage !== false && item.image ? (
                <div className="rounded-[1.55rem] bg-[#fffaf2] p-2 shadow-[0_22px_52px_-34px_rgba(75,50,32,0.55)] ring-1 ring-[#e8d9c6]/80">
                  <LightboxImage
                    src={item.image}
                    alt={item.caption}
                    caption={item.caption}
                    ratio={item.ratio}
                    sizes="(max-width: 640px) 78vw, 420px"
                    className="rounded-[1.22rem]"
                  />
                </div>
              ) : null}
              <figcaption className="mt-3.5 flex items-start justify-between gap-3 px-1">
                <p className="font-serif text-[13px] leading-6 text-[#5d4c3e] sm:text-sm sm:leading-7">
                  {item.caption}
                </p>
                <span className="mt-1 shrink-0 font-serif text-[10px] tracking-[0.15em] text-[#b4866d] tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/** 05 一起去旅行：大图与小图交错，只展示已配置的地点与日期 */
export function TravelSection({ config }: { config: AnniversaryConfig }) {
  const items = config.travel.items.filter((item) => item.enabled !== false);
  if (items.length === 0) return null;

  return (
    <section id="travel" aria-label="一起去旅行" className="bg-[#f5eee3]">
      <div className="mx-auto max-w-5xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeading
          eyebrow={config.travel.chapterMark ?? "CHAPTER 05 · TRAVEL"}
          index="05"
          title={config.travel.title}
          intro={config.travel.intro}
        />

        <div className="mt-12 grid grid-cols-12 gap-x-4 gap-y-11 sm:mt-16 sm:gap-x-6 sm:gap-y-4">
          {items.map((item, index) => {
            const location = item.location?.trim();
            const date = item.date?.trim();
            return (
              <figure
                key={`${item.image}-${index}`}
                className={`col-span-12 ${TRAVEL_LAYOUT[index % TRAVEL_LAYOUT.length] ?? "sm:col-span-6"}`}
              >
                {item.showImage !== false && item.image ? (
                  <div className="rounded-[1.55rem] bg-[#fffaf2] p-2 shadow-[0_24px_55px_-36px_rgba(75,50,32,0.55)] ring-1 ring-[#e8d9c6]/80">
                    <LightboxImage
                      src={item.image}
                      alt={item.caption}
                      caption={item.caption}
                      ratio={item.ratio}
                      sizes="(max-width: 640px) 100vw, 46vw"
                      className="rounded-[1.22rem]"
                    />
                  </div>
                ) : null}
                <figcaption className="mt-3.5 px-1">
                  {location || date ? (
                    <p className="mb-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] tracking-[0.08em] text-[#9a745f]">
                      {location ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin aria-hidden className="h-3 w-3" />
                          {location}
                        </span>
                      ) : null}
                      {date ? <span className="tabular-nums">{formatDotDate(date)}</span> : null}
                    </p>
                  ) : null}
                  <p className="font-serif text-[13px] leading-6 text-[#5d4c3e] sm:text-sm sm:leading-7">
                    {item.caption}
                  </p>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
