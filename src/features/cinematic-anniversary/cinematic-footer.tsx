"use client";

import { ArrowUp } from "lucide-react";
import type { CinematicAnniversaryConfig } from "./cinematic-config";

/** 片尾字幕与回到顶部入口 */
export function CinematicFooter({
  config,
  onBackToTop,
}: {
  config: CinematicAnniversaryConfig;
  onBackToTop: () => void;
}) {
  return (
    <footer aria-label="片尾字幕" className="relative overflow-hidden border-t border-[#302622] bg-[#070606]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(111,35,42,0.18)_0%,transparent_60%)]"
      />
      <div className="relative mx-auto max-w-3xl px-5 py-16 text-center sm:py-20">
        <p className="text-[9px] tracking-[0.4em] text-[#a48c71] uppercase sm:text-[10px]">
          THE END? · PRIVATE SCREENING
        </p>
        <p className="mt-5 font-serif text-2xl leading-tight tracking-[0.14em] text-[#f5ecdf] sm:text-4xl">
          TO BE CONTINUED……
        </p>
        <p className="mt-4 font-serif text-sm tracking-[0.14em] text-[#cbbcab] sm:text-base">
          我们的故事，还在继续。
        </p>
        <span aria-hidden className="cinematic-accent-bg mx-auto mt-7 block h-px w-12 opacity-60" />
        <p className="mt-6 text-[10px] tracking-[0.24em] text-[#8f7a67]">
          {config.couple.maleName} × {config.couple.femaleName} · 时光放映厅
        </p>
        <p className="mt-2 text-[9px] tracking-[0.28em] text-[#6f5f51] uppercase">
          SHIYU · 为你们放映这一刻
        </p>

        <button
          type="button"
          onClick={onBackToTop}
          className="cinematic-button-outline mt-9 inline-flex min-h-11 items-center gap-2 border px-6 py-2.5 text-[11px] tracking-[0.2em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C9A875]"
        >
          <ArrowUp aria-hidden className="h-3.5 w-3.5" />
          回到顶部
        </button>
      </div>
    </footer>
  );
}
