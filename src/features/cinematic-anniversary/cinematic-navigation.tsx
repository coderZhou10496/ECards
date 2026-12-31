"use client";

import { useEffect, useRef, useState } from "react";

const SECTION_LINKS = [
  { id: "hero", label: "片头 · 正在放映" },
  { id: "meeting", label: "第一幕 · 初次相遇" },
  { id: "daily", label: "第二幕 · 日常片段" },
  { id: "dating", label: "第三幕 · 心动约会" },
  { id: "travel", label: "第四幕 · 一起旅行" },
  { id: "milestones", label: "特别篇 · 重要时刻" },
  { id: "anniversary", label: "周年特辑 · 此刻" },
  { id: "letter", label: "片尾 · 写给你的信" },
];

/** 轻量章节进度条 + 桌面端右侧章节导航（手机端仅保留顶部细进度条，不遮挡正文） */
export function CinematicNavigation() {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState("hero");
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    function update() {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      setProgress(max > 0 ? Math.min(1, Math.max(0, y / max)) : 0);

      const probe = y + window.innerHeight * 0.42;
      let current = SECTION_LINKS[0]?.id ?? "hero";
      for (const item of SECTION_LINKS) {
        const node = document.getElementById(item.id);
        if (node && node.offsetTop <= probe) current = item.id;
      }
      setActive(current);
    }

    function schedule() {
      if (frameRef.current !== null) return;
      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = null;
        update();
      });
    }

    const initialFrame = window.requestAnimationFrame(update);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(initialFrame);
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  function jumpTo(id: string) {
    const node = document.getElementById(id);
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  return (
    <>
      <div aria-hidden className="fixed inset-x-0 top-0 z-[75] h-[2px] bg-white/5">
        <div
          className="cinematic-accent-bg h-full origin-left transition-transform duration-150 ease-out"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      <nav
        aria-label="章节导航"
        className="fixed top-1/2 right-5 z-40 hidden -translate-y-1/2 flex-col items-end gap-3.5 xl:flex"
      >
        {SECTION_LINKS.map((item) => {
          const isActive = active === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                jumpTo(item.id);
              }}
              aria-label={item.label}
              aria-current={isActive ? "true" : undefined}
              className="group flex items-center gap-3 py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A875]"
            >
              <span
                className={`text-[9px] tracking-[0.22em] transition-opacity duration-300 ${
                  isActive
                    ? "text-[#d8c3a4] opacity-100"
                    : "text-[#c7b9a8] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                }`}
              >
                {item.label}
              </span>
              <span
                aria-hidden
                className={`block h-px transition-all duration-300 ${
                  isActive
                    ? "cinematic-accent-bg w-7"
                    : "w-3.5 bg-white/30 group-hover:bg-white/60"
                }`}
              />
            </a>
          );
        })}
      </nav>
    </>
  );
}
