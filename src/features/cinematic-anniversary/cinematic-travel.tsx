import { MapPin } from "lucide-react";
import { parseDateOnly } from "@/lib/love-days";
import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicChapterHeading } from "./cinematic-heading";
import { CinematicImage } from "./cinematic-lightbox";
import { CinematicReveal } from "./cinematic-reveal";
import { formatDotDate } from "./cinematic-utils";

/** 第五幕：一起旅行（宽幅旅行剧照左右交错，未配置地点/日期时不显示） */
export function CinematicTravelSection({ config }: { config: CinematicAnniversaryConfig }) {
  const items = config.travel.items.filter((item) => item.enabled !== false);
  if (items.length === 0) return null;

  return (
    <section id="travel" aria-label="第四幕：一起旅行" className="relative overflow-hidden bg-[#0d0b0b]">
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(111,35,42,0.2)_0%,transparent_68%)]"
      />
      <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        <CinematicChapterHeading
          mark={config.travel.chapterMark}
          title={config.travel.title}
          intro={config.travel.intro}
        />

        <div className="mt-14 space-y-16 sm:mt-20 sm:space-y-24">
          {items.map((item, index) => {
            const reverse = index % 2 === 1;
            const location = item.location?.trim();
            const rawDate = item.date?.trim();
            const date = rawDate && parseDateOnly(rawDate) ? formatDotDate(rawDate) : "";
            const showImage = item.showImage !== false && Boolean(item.image);
            return (
              <article
                key={`${item.image}-${index}`}
                className="grid items-center gap-7 lg:grid-cols-12 lg:gap-10"
              >
                {showImage ? (
                <CinematicReveal
                  className={
                    reverse
                      ? "lg:order-2 lg:col-span-7 lg:col-start-6"
                      : "lg:order-1 lg:col-span-7"
                  }
                >
                  <div
                    className={`relative ${
                      item.ratio === "portrait"
                        ? "mx-auto w-full max-w-[260px] sm:max-w-[300px]"
                        : "w-full"
                    }`}
                  >
                    <div className="border border-[#302622] bg-[#141110] p-2">
                      <CinematicImage
                        src={item.image}
                        alt={item.caption}
                        caption={item.caption}
                        ratio={item.ratio}
                        sizes={
                          item.ratio === "portrait"
                            ? "(max-width: 1024px) 70vw, 300px"
                            : "(max-width: 1024px) 100vw, 760px"
                        }
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[9px] tracking-[0.24em] text-[#9b8570] uppercase">
                      <span>MEMORY LOG · {String(index + 1).padStart(2, "0")}</span>
                      <span>{item.ratio === "portrait" ? "PORTRAIT" : "WIDESCREEN"}</span>
                    </div>
                  </div>
                </CinematicReveal>
                ) : null}

                <CinematicReveal
                  className={
                    showImage
                      ? reverse
                        ? "lg:order-1 lg:col-span-4 lg:col-start-1"
                        : "lg:order-2 lg:col-span-4 lg:col-start-9"
                      : "lg:col-span-8 lg:col-start-3"
                  }
                  delay={120}
                >
                  <p className="cinematic-accent-text text-[9px] tracking-[0.3em] uppercase sm:text-[10px]">
                    {index % 2 === 0 ? "NEXT DESTINATION" : "MEMORY LOG"}
                  </p>
                  <span aria-hidden className="cinematic-accent-bg mt-4 block h-px w-10 opacity-70" />
                  {location ? (
                    <p className="mt-4 flex items-center gap-1.5 text-xs tracking-[0.12em] text-[#d6bd97]">
                      <MapPin aria-hidden className="h-3.5 w-3.5" />
                      {location}
                    </p>
                  ) : null}
                  {date ? (
                    <p className="mt-1.5 text-[10px] tracking-[0.22em] text-[#9e8a77] tabular-nums">
                      {date}
                    </p>
                  ) : null}
                  <p className="mt-4 font-serif text-[17px] leading-8 text-[#e7dbcd] sm:text-lg sm:leading-9">
                    {item.caption}
                  </p>
                </CinematicReveal>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
