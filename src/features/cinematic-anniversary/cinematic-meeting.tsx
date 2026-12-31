import type { CinematicAnniversaryConfig } from "./cinematic-config";
import { CinematicImage } from "./cinematic-lightbox";
import { CinematicReveal } from "./cinematic-reveal";
import { formatDotDate, resolveFirstMeetingDate, splitParagraphs } from "./cinematic-utils";

/** 第二幕：初次相遇（宽幅电影剧照 + 克制旁白，未提供日期/故事时使用默认文案并隐藏日期） */
export function CinematicMeetingSection({ config }: { config: CinematicAnniversaryConfig }) {
  if (!config.meeting.enabled) return null;

  const { meeting, couple } = config;
  const hasMeetingImage = meeting.showImage !== false && Boolean(meeting.image);
  const paragraphs = meeting.story.trim() ? splitParagraphs(meeting.story) : meeting.defaultBody;
  const meetingDate = resolveFirstMeetingDate({
    meetingDate: meeting.date,
    coupleFirstMeetingDate: couple.firstMeetingDate,
  });

  return (
    <section id="meeting" aria-label="第一幕：初次相遇" className="relative overflow-hidden bg-[#0d0b0b]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_35%,rgba(111,35,42,0.2)_0%,transparent_55%)]"
      />
      <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-10 sm:py-28 lg:px-14 lg:py-32">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
          {hasMeetingImage ? (
            <CinematicReveal className="lg:col-span-5">
              <div className="relative mx-auto w-full max-w-[270px] sm:max-w-[320px] lg:mx-0 lg:ml-10">
                <div
                  aria-hidden
                  className="cinematic-accent-border absolute -inset-3 border opacity-30"
                />
                <CinematicImage
                  src={meeting.image}
                  alt={meeting.tag || "第一次相遇"}
                  caption={meeting.tag}
                  ratio={meeting.ratio}
                  sizes="(max-width: 640px) 70vw, 320px"
                />
                <div className="mt-4 flex items-center justify-between gap-3 text-[9px] tracking-[0.26em] text-[#d6bd97]/70 uppercase">
                  <span>SCENE 01</span>
                  <span className="tabular-nums">
                    {meetingDate ? formatDotDate(meetingDate) : "TAKE 01"}
                  </span>
                </div>
              </div>
            </CinematicReveal>
          ) : null}

          <div className={hasMeetingImage ? "lg:col-span-7" : "lg:col-span-12"}>
            <CinematicReveal delay={100}>
              <p className="flex items-center gap-3 text-[10px] tracking-[0.3em] text-[#d6bd97]/85 uppercase sm:text-[11px]">
                <span aria-hidden className="cinematic-accent-bg h-px w-8 shrink-0 opacity-70" />
                {meeting.chapterMark}
              </p>
              <h2 className="mt-5 text-balance font-serif text-[1.7rem] leading-[1.35] font-medium tracking-[0.03em] text-[#f7efe5] sm:text-4xl lg:text-[2.7rem]">
                {meeting.title}
              </h2>
              {meetingDate ? (
                <p className="cinematic-accent-text mt-4 text-[11px] tracking-[0.24em] tabular-nums">
                  初次相遇 · {formatDotDate(meetingDate)}
                </p>
              ) : null}

              <div className="mt-7 space-y-4 border-l border-[#c9a875]/30 pl-5 sm:mt-8 sm:space-y-5 sm:pl-7">
                {paragraphs.map((paragraph, index) => (
                  <p
                    key={`${index}-${paragraph.slice(0, 8)}`}
                    className="max-w-2xl font-serif text-[14px] leading-8 text-[#d9cdbf] sm:text-[15px] sm:leading-9"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>

              <p className="mt-8 max-w-xl font-serif text-[13px] leading-7 text-[#d6bd97]/80 sm:text-sm">
                “{meeting.auxiliaryLine}”
              </p>
              <p className="mt-5 text-[9px] tracking-[0.26em] text-[#9e8a77] uppercase sm:text-[10px]">
                {meeting.tag}
              </p>
            </CinematicReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
