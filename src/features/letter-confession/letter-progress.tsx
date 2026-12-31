"use client";

export const LETTER_CHAPTERS = [
  { id: "letter-hero", label: "封面" },
  { id: "opening", label: "相遇" },
  { id: "moments", label: "心动" },
  { id: "feelings", label: "心意" },
  { id: "main-letter", label: "情书" },
  { id: "preparation", label: "准备" },
  { id: "confession", label: "告白" },
  { id: "response", label: "回信" },
] as const;

/** 轻量阅读进度：仅保留顶部细线，不显示右上角页码标签 */
export function LetterReadingProgress({
  show,
  progress,
}: {
  show: boolean;
  progress: number;
  activeIndex?: number;
}) {
  if (!show) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-[#51463D]/8">
      <div
        className="h-full bg-[var(--letter-accent,#9B625D)] transition-[width] duration-150 ease-out"
        style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }}
      />
    </div>
  );
}
