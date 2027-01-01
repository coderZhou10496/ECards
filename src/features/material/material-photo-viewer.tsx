"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, type MouseEvent as ReactMouseEvent, type TouchEvent as ReactTouchEvent } from "react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";

export type MaterialPhotoViewerItem = {
  src: string;
  alt: string;
};

/** 资料收集页已上传照片的全屏查看器：支持左右切换、键盘与手机滑动 */
export function MaterialPhotoViewer({
  items,
  index,
  onIndexChange,
  onClose,
}: {
  items: MaterialPhotoViewerItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const mouseDragRef = useRef<{ x: number; y: number } | null>(null);
  const gestureHandledRef = useRef(false);
  const active = items[index];

  const showPrev = useCallback(() => {
    if (items.length <= 1) return;
    onIndexChange((index - 1 + items.length) % items.length);
  }, [index, items.length, onIndexChange]);

  const showNext = useCallback(() => {
    if (items.length <= 1) return;
    onIndexChange((index + 1) % items.length);
  }, [index, items.length, onIndexChange]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft") showPrev();
      else if (event.key === "ArrowRight") showNext();
    }
    window.addEventListener("keydown", handleKeyDown);
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [onClose, showNext, showPrev]);

  function handleTouchStart(event: ReactTouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    gestureHandledRef.current = false;
  }

  function handleTouchMove(event: ReactTouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    const touch = event.touches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) && event.cancelable) {
      event.preventDefault();
    }
  }

  function handleTouchEnd(event: ReactTouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      gestureHandledRef.current = true;
      if (dx < 0) showNext();
      else showPrev();
    }
  }

  function handleMouseDown(event: ReactMouseEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button")) return;
    mouseDragRef.current = { x: event.clientX, y: event.clientY };
  }

  function handleMouseUp(event: ReactMouseEvent<HTMLDivElement>) {
    const start = mouseDragRef.current;
    mouseDragRef.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
      gestureHandledRef.current = true;
      if (dx < 0) showNext();
      else showPrev();
    }
  }

  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col bg-black/95 text-white backdrop-blur-sm"
      style={{ touchAction: "none", overscrollBehavior: "contain" }}
      role="dialog"
      aria-modal="true"
      aria-label={`查看照片大图：${active.alt}`}
      onClick={(event) => {
        if (gestureHandledRef.current) {
          gestureHandledRef.current = false;
          return;
        }
        if (event.target === event.currentTarget) onClose();
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStartRef.current = null;
      }}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
    >
      <div
        className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 sm:px-8"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="text-sm tracking-[0.18em] text-white/75 tabular-nums">
          {index + 1} / {items.length}
        </span>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="关闭大图"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X aria-hidden className="h-5 w-5" />
        </button>
      </div>

      <div
        className="relative min-h-0 flex-1 px-4 pb-6 sm:px-16"
        onClick={(event) => event.stopPropagation()}
      >
        {items.length > 1 ? (
          <button
            type="button"
            onClick={showPrev}
            aria-label="上一张照片"
            className="absolute top-1/2 left-2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white shadow-lg backdrop-blur transition-colors hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:left-4"
          >
            <ChevronLeft aria-hidden className="h-5 w-5" />
          </button>
        ) : null}

        <div className="relative mx-auto h-full w-full max-w-5xl">
          <Image
            key={active.src}
            src={active.src}
            alt={active.alt}
            fill
            unoptimized
            priority
            sizes="100vw"
            className="select-none object-contain"
          />
        </div>

        {items.length > 1 ? (
          <button
            type="button"
            onClick={showNext}
            aria-label="下一张照片"
            className="absolute top-1/2 right-2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white shadow-lg backdrop-blur transition-colors hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:right-4"
          >
            <ChevronRight aria-hidden className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      <p className="px-5 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs tracking-wide text-white/65">
        {items.length > 1 ? "左右滑动切换照片 · 点击右上角关闭" : "点击右上角关闭"}
      </p>
    </div>
  );
}

/** 图片卡片右下角的放大提示图标 */
export function PhotoZoomHint() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white shadow-sm backdrop-blur-sm"
    >
      <Maximize2 className="h-3.5 w-3.5" />
    </span>
  );
}
