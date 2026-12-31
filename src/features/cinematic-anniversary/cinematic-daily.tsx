import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicChapterHeading } from "./cinematic-heading";
import { CinematicImage } from "./cinematic-lightbox";
import { CinematicReveal } from "./cinematic-reveal";

/** 第三幕：日常片段（一张宽幅主剧照 + 胶片照片墙错落排布，手机端单列） */
export function CinematicDailySection({ config }: { config: CinematicAnniversaryConfig }) {
  const items = config.daily.items.filter((item) => item.enabled !== false);
  if (items.length === 0) return null;

  const [featured, ...rest] = items;
  if (!featured) return null;

  return (
    <section id="daily" aria-label="第二幕：日常片段" className="relative overflow-hidden bg-[#0b0a0a]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        <CinematicChapterHeading
          mark={config.daily.chapterMark}
          title={config.daily.title}
          intro={config.daily.intro}
        />

        <CinematicReveal className="mt-12 sm:mt-16">
          <figure>
            {featured.showImage !== false && featured.image ? (
              <div className="border border-[#302622] bg-[#141110] p-2 sm:p-2.5">
                <div className={featured.ratio === "portrait" ? "mx-auto max-w-[360px]" : ""}>
                  <CinematicImage
                    src={featured.image}
                    alt={featured.caption}
                    caption={featured.caption}
                    ratio={featured.ratio}
                    sizes="(max-width: 1024px) 100vw, 1200px"
                  />
                </div>
              </div>
            ) : null}
            <figcaption className="mt-4 flex items-start gap-3.5 px-1">
              <span className="cinematic-accent-text mt-1 shrink-0 font-serif text-[11px] tracking-[0.2em] tabular-nums">
                01
              </span>
              <p className="max-w-2xl font-serif text-[15px] leading-7 text-[#e9dfd2] sm:text-lg sm:leading-8">
                {featured.caption}
              </p>
            </figcaption>
          </figure>
        </CinematicReveal>

        {rest.length > 0 ? (
          <div className="mt-12 columns-1 gap-7 sm:columns-2 sm:gap-8 lg:columns-3 lg:gap-9">
            {rest.map((item, index) => (
              <CinematicReveal
                key={`${item.image}-${index}`}
                className="mb-10 break-inside-avoid sm:mb-12"
                delay={(index % 3) * 70}
              >
                <figure>
                  {item.showImage !== false && item.image ? (
                    <div className="border border-[#302622] bg-[#141110] p-2">
                      <CinematicImage
                        src={item.image}
                        alt={item.caption}
                        caption={item.caption}
                        ratio={item.ratio}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                    </div>
                  ) : null}
                  <figcaption className="mt-3.5 flex items-start gap-3 px-1">
                    <span className="cinematic-accent-text mt-0.5 shrink-0 font-serif text-[10px] tracking-[0.18em] tabular-nums">
                      {String(index + 2).padStart(2, "0")}
                    </span>
                    <p className="font-serif text-[13px] leading-6 text-[#cfc2b3] sm:text-sm sm:leading-7">
                      {item.caption}
                    </p>
                  </figcaption>
                </figure>
              </CinematicReveal>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
