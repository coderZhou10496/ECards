"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { X } from "lucide-react";

const PETAL_COLORS = ["#d9a396", "#e8c9a8", "#c98c84", "#e6b7a8", "#d8b98c"];
const PETAL_COUNT = 16;

type Petal = {
  id: number;
  left: number;
  delay: number;
  duration: number;
  size: number;
  drift: number;
  color: string;
  rotate: number;
  round: boolean;
};

function buildPetals(): Petal[] {
  return Array.from({ length: PETAL_COUNT }, (_, index) => ({
    id: index,
    left: (index * 37 + 11) % 100,
    delay: (index * 260) % 1600,
    duration: 4800 + ((index * 431) % 1900),
    size: 9 + ((index * 5) % 8),
    drift: ((index * 53) % 120) - 60,
    color: PETAL_COLORS[index % PETAL_COLORS.length] ?? "#d9a396",
    rotate: (index * 47) % 360,
    round: index % 5 === 0,
  }));
}

/**
 * 周年庆祝效果：只在周年当天触发一次，轻柔花瓣飘落，不阻挡点击与文字；
 * 自动结束，也可以手动关闭；尊重 prefers-reduced-motion。
 */
export function AnniversaryEffects({ active }: { active: boolean }) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!active) return;
    const hideTimer = window.setTimeout(() => setDismissed(true), 7600);
    return () => window.clearTimeout(hideTimer);
  }, [active]);

  if (!active || dismissed) return null;
  const petals = buildPetals();

  return (
    <>
      <div
        aria-hidden
        className="anniversary-effects pointer-events-none fixed inset-0 z-[55] overflow-hidden"
      >
        {petals.map((petal) => (
          <span
            key={petal.id}
            className={`anniversary-petal ${petal.round ? "rounded-full" : "rounded-[70%_0_70%_0]"}`}
            style={
              {
                left: `${petal.left}%`,
                width: `${petal.size}px`,
                height: `${petal.size + (petal.round ? 0 : 4)}px`,
                backgroundColor: petal.color,
                animationDelay: `${petal.delay}ms`,
                animationDuration: `${petal.duration}ms`,
                opacity: 0,
                "--petal-drift": `${petal.drift}px`,
                "--petal-rotate": `${petal.rotate}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="关闭周年庆祝效果"
        className="anniversary-effects-control fixed top-[max(3.25rem,calc(env(safe-area-inset-top)+2.75rem))] right-4 z-[60] inline-flex min-h-9 items-center gap-1 rounded-full border border-[#e2cfba] bg-[#fffaf2]/92 px-3 py-1.5 text-[10px] tracking-[0.08em] text-[#8b6553] shadow-sm backdrop-blur transition-colors hover:bg-[#fffaf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c6157]"
      >
        <X aria-hidden className="h-3 w-3" />
        关闭花瓣效果
      </button>
    </>
  );
}
