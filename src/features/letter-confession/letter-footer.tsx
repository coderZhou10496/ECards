"use client";

import { ArrowUp } from "lucide-react";

/** 页脚：品牌落款与回到顶部入口 */
export function LetterFooter({
  copy,
  onBackToTop,
}: {
  copy: { brand: string; note: string; backToTop: string };
  onBackToTop: () => void;
}) {
  return (
    <footer className="letter-paper-bg border-t border-dashed border-[#d7c5af] px-5 py-12 text-center">
      <button
        type="button"
        onClick={onBackToTop}
        className="letter-button-outline inline-flex min-h-11 items-center gap-2 px-5 text-xs tracking-[0.1em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent)]"
      >
        <ArrowUp aria-hidden className="h-3.5 w-3.5" />
        {copy.backToTop}
      </button>
      <p className="mt-6 text-[11px] leading-6 text-[var(--letter-muted)]">{copy.note}</p>
      <p className="mt-1 text-[10px] tracking-[0.3em] text-[var(--letter-muted)]/80">{copy.brand}</p>
    </footer>
  );
}
