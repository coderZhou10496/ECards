import { Sparkles } from "lucide-react";
import type { AnniversaryConfig } from "./anniversary-config";
import { formatDotDate } from "./anniversary-utils";
import { LightboxImage } from "./image-lightbox";
import { SectionHeading } from "./section-heading";

export function MeetingSection({ config }: { config: AnniversaryConfig }) {
  const { meeting, couple } = config;
  if (!meeting.enabled) return null;
  const hasMeetingImage = meeting.showImage !== false && Boolean(meeting.image);

  const storyParagraphs = meeting.story.trim()
    ? meeting.story
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
    : meeting.defaultBody;
  const meetingDate = couple.firstMeetingDate.trim();

  return (
    <section id="meeting" aria-label="关于相遇" className="scroll-mt-4 bg-[#fbf6ee]">
      <div className="mx-auto max-w-5xl px-5 py-20 sm:px-8 sm:py-28">
        <SectionHeading
          eyebrow={meeting.chapterMark ?? "CHAPTER 02 · FIRST MEETING"}
          index="02"
          title={meeting.sectionTitle ?? "关于相遇 · 故事从那一天开始"}
        />

        <div className="mt-12 grid items-center gap-10 sm:mt-16 sm:grid-cols-12 sm:gap-14">
          {hasMeetingImage ? (
            <div className="sm:col-span-5">
              <figure className="mx-auto max-w-[19rem] sm:max-w-none">
                <div className="rounded-[1.7rem] bg-[#fffaf2] p-2.5 shadow-[0_28px_65px_-38px_rgba(75,50,32,0.55)] ring-1 ring-[#e5d5c0]/80">
                  <LightboxImage
                    src={meeting.image}
                    alt="第一次相遇的画面"
                    caption="第一次相遇，故事从这里开始"
                    ratio={meeting.ratio}
                    sizes="(max-width: 640px) 76vw, 340px"
                    className="rounded-[1.25rem]"
                  />
                  <figcaption className="flex items-center justify-center gap-1.5 px-2 py-3 text-[10px] tracking-[0.2em] text-[#9c7f68]">
                    <Sparkles aria-hidden className="h-3 w-3" />
                    {meeting.tag}
                  </figcaption>
                </div>
              </figure>
            </div>
          ) : null}

          <div className={hasMeetingImage ? "sm:col-span-7" : "sm:col-span-12"}>
            {meetingDate ? (
              <p className="mb-4 inline-flex items-center rounded-full border border-[#dcc5ad]/80 bg-[#f7ecdd]/70 px-3.5 py-1 text-[11px] tracking-[0.14em] text-[#8e6757] tabular-nums">
                初次相遇 · {formatDotDate(meetingDate)}
              </p>
            ) : null}
            <h3 className="font-serif text-[1.65rem] leading-[1.45] font-medium tracking-[0.02em] text-[#2f2620] sm:text-[2rem]">
              {meeting.title}
            </h3>
            <div className="mt-6 space-y-4 font-serif text-[15px] leading-8 text-[#5d4c3e] sm:text-base sm:leading-9">
              {storyParagraphs.map((paragraph, index) => (
                <p key={`${index}-${paragraph.slice(0, 12)}`}>{paragraph}</p>
              ))}
            </div>
            <div aria-hidden className="mt-8 flex items-center gap-3 text-[#b38672]">
              <span className="h-px w-10 bg-[#d5bda6]" />
              <span className="font-serif text-[11px] tracking-[0.25em]">OUR STORY BEGINS</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
