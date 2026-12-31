import type { ReactNode } from "react";
import { CinematicReveal } from "./cinematic-reveal";

/** 电影章节标题卡：英文章节标识 + 香槟金细线 + 中文标题 + 引导文案 */
export function CinematicChapterHeading({
  mark,
  title,
  intro,
  align = "left",
  className = "",
  children,
}: {
  mark: string;
  title: string;
  intro?: string;
  align?: "left" | "center";
  className?: string;
  children?: ReactNode;
}) {
  const centered = align === "center";
  return (
    <CinematicReveal
      className={`${centered ? "mx-auto max-w-3xl text-center" : "max-w-3xl"} ${className}`}
    >
      <p
        className={`flex items-center gap-3.5 text-[10px] tracking-[0.3em] text-[#d6bd97]/85 uppercase sm:text-[11px] ${
          centered ? "justify-center" : ""
        }`}
      >
        <span aria-hidden className="cinematic-accent-bg h-px w-8 shrink-0 opacity-70" />
        <span>{mark}</span>
        <span aria-hidden className="cinematic-accent-bg h-px w-8 shrink-0 opacity-70" />
      </p>
      <h2 className="mt-5 text-balance font-serif text-[1.65rem] leading-[1.35] font-medium tracking-[0.03em] text-[#f7efe5] sm:text-4xl sm:leading-[1.3] lg:text-[2.65rem]">
        {title}
      </h2>
      {intro ? (
        <p
          className={`mt-5 max-w-2xl text-pretty text-[13.5px] leading-7 text-[#c9bcad] sm:text-[15px] sm:leading-8 ${
            centered ? "mx-auto" : ""
          }`}
        >
          {intro}
        </p>
      ) : null}
      {children}
    </CinematicReveal>
  );
}
