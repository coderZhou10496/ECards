"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { X } from "lucide-react";

const SPARK_COLORS = ["#e8cf9f", "#c9a875", "#f4e3c2", "#b58d58", "#d9b37a"];
const SPARK_COUNT = 16;

type Spark = {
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

function buildSparks(): Spark[] {
  return Array.from({ length: SPARK_COUNT }, (_, index) => ({
    id: index,
    left: (index * 41 + 7) % 100,
    delay: (index * 280) % 1800,
    duration: 5200 + ((index * 431) % 1900),
    size: 4 + ((index * 3) % 6),
    drift: ((index * 57) % 110) - 55,
    color: SPARK_COLORS[index % SPARK_COLORS.length] ?? "#c9a875",
    rotate: (index * 43) % 360,
    round: index % 4 !== 0,
  }));
}

/**
 * 周年光效：仅在周年当天短暂出现，香槟金光点/轻盈花瓣缓慢飘落，
 * 不阻挡点击与文字；自动结束，也可手动关闭；减少动态效果偏好下隐藏。
 */
export function CinematicEffects({ active }: { active: boolean }) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!active) return;
    const hideTimer = window.setTimeout(() => setDismissed(true), 7200);
    return () => window.clearTimeout(hideTimer);
  }, [active]);

  if (!active || dismissed) return null;
  const sparks = buildSparks();

  return (
    <>
      <div
        aria-hidden
        className="cinematic-effects pointer-events-none fixed inset-0 z-[90] overflow-hidden"
      >
        {sparks.map((spark) => (
          <span
            key={spark.id}
            className={`cinematic-spark ${spark.round ? "rounded-full" : "rounded-[70%_0_70%_0]"}`}
            style={
              {
                left: `${spark.left}%`,
                width: `${spark.size}px`,
                height: `${spark.size + (spark.round ? 0 : 3)}px`,
                backgroundColor: spark.color,
                animationDelay: `${spark.delay}ms`,
                animationDuration: `${spark.duration}ms`,
                opacity: 0,
                "--spark-drift": `${spark.drift}px`,
                "--spark-rotate": `${spark.rotate}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="关闭周年光效"
        className="cinematic-effects-control fixed top-[max(3.4rem,calc(env(safe-area-inset-top)+2.9rem))] right-4 z-[95] inline-flex min-h-9 items-center gap-1.5 border border-[#c9a875]/35 bg-[#12100f]/85 px-3 py-1.5 text-[10px] tracking-[0.1em] text-[#e4d2b4] backdrop-blur transition-colors hover:bg-[#1c1714] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A875]"
      >
        <X aria-hidden className="h-3 w-3" />
        关闭周年光效
      </button>
    </>
  );
}
