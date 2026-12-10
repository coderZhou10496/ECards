"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";

export type LovePhoto = { url: string; caption: string };

/**
 * 相册：原生横向滚动 + scroll-snap，触摸滑动即系统行为（iOS/微信稳定），
 * 按钮和圆点只是键盘/桌面端的补充。图片懒加载，容器固定比例避免跳动。
 */
export function PhotoGallery({ photos }: { photos: LovePhoto[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [broken, setBroken] = useState<Record<number, boolean>>({});

  const scrollTo = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track) return;
      const next = Math.max(0, Math.min(index, photos.length - 1));
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({
        left: next * track.clientWidth,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    },
    [photos.length],
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const width = track.clientWidth || 1;
        setActive(Math.round(track.scrollLeft / width));
      });
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (photos.length === 0) return null;

  return (
    <section aria-label="照片回忆" className="mt-14">
      <div className="mb-4 flex items-end justify-between">
        <h2 className="text-ink font-serif text-lg">我们的照片</h2>
        <span className="text-muted text-xs tabular-nums">
          {active + 1} / {photos.length}
        </span>
      </div>

      <div
        ref={trackRef}
        className="no-scrollbar -mx-1 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {photos.map((photo, index) => (
          <figure key={`${photo.url}-${index}`} className="w-full shrink-0 snap-center px-1">
            <div className="bg-paper-deep relative aspect-[4/5] w-full overflow-hidden rounded-2xl">
              {broken[index] ? (
                <div className="text-muted absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs">
                  <ImageOff aria-hidden className="h-5 w-5" />
                  这张照片暂时无法显示
                </div>
              ) : (
                <Image
                  src={photo.url}
                  alt={photo.caption || `回忆照片 ${index + 1}`}
                  fill
                  unoptimized
                  sizes="(max-width: 480px) 100vw, 480px"
                  loading={index === 0 ? "eager" : "lazy"}
                  onError={() => setBroken((prev) => ({ ...prev, [index]: true }))}
                  className="object-cover"
                />
              )}
            </div>
            {photo.caption ? (
              <figcaption className="text-muted mt-2 px-1 text-center text-xs leading-5">
                {photo.caption}
              </figcaption>
            ) : null}
          </figure>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => scrollTo(active - 1)}
          disabled={active <= 0}
          aria-label="上一张照片"
          className="border-line text-ink-soft grid h-9 w-9 place-items-center rounded-full border disabled:opacity-30"
        >
          <ChevronLeft aria-hidden className="h-4 w-4" />
        </button>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {photos.map((photo, index) => (
            <button
              key={`dot-${photo.url}-${index}`}
              type="button"
              onClick={() => scrollTo(index)}
              aria-label={`查看第 ${index + 1} 张照片`}
              aria-current={index === active}
              className={`h-1.5 rounded-full transition-all ${
                index === active ? "bg-rose w-4" : "bg-line w-1.5"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollTo(active + 1)}
          disabled={active >= photos.length - 1}
          aria-label="下一张照片"
          className="border-line text-ink-soft grid h-9 w-9 place-items-center rounded-full border disabled:opacity-30"
        >
          <ChevronRight aria-hidden className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
