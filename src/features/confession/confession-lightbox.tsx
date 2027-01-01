"use client";

import Image from "next/image";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { ChevronLeft, ChevronRight, ImageOff, X } from "lucide-react";
import type { ConfessionImage } from "./confession-config";

export type ConfessionLightboxItem = {
  src: string;
  alt: string;
  caption?: string;
};

type ConfessionLightboxContextValue = {
  open: (src: string) => void;
};

const ConfessionLightboxContext = createContext<ConfessionLightboxContextValue | null>(null);

export function useConfessionLightbox() {
  return useContext(ConfessionLightboxContext);
}

function LightboxImage({ item }: { item: ConfessionLightboxItem }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === item.src) {
    return (
      <div
        role="img"
        aria-label={item.alt}
        className="relative flex h-[58vh] w-full max-w-4xl items-center justify-center rounded-2xl bg-[#2a211c] text-[#bda892] sm:h-[66vh]"
      >
        <ImageOff aria-hidden className="h-7 w-7" />
      </div>
    );
  }
  return (
    <Image
      src={item.src}
      alt={item.alt}
      fill
      unoptimized
      priority
      sizes="92vw"
      className="select-none object-contain"
      onError={() => setFailedSrc(item.src)}
    />
  );
}

/**
 * 恋爱表白（电影告白）图片灯箱：
 * 支持左右按钮、键盘 ← →、Esc、手机左右滑动和桌面鼠标左右拖动浏览。
 */
export function ConfessionLightboxProvider({
  items,
  children,
}: {
  items: ConfessionLightboxItem[];
  children: ReactNode;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const mouseDragRef = useRef<{ x: number; y: number } | null>(null);
  const gestureHandledRef = useRef(false);
  const opened = activeIndex !== null;

  const open = useCallback(
    (src: string) => {
      const index = items.findIndex((item) => item.src === src);
      setActiveIndex(index >= 0 ? index : 0);
    },
    [items],
  );

  const close = useCallback(() => setActiveIndex(null), []);

  const showPrev = useCallback(() => {
    setActiveIndex((current) =>
      current === null ? current : (current - 1 + items.length) % items.length,
    );
  }, [items.length]);

  const showNext = useCallback(() => {
    setActiveIndex((current) => (current === null ? current : (current + 1) % items.length));
  }, [items.length]);

  useEffect(() => {
    if (!opened) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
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
  }, [opened, close, showPrev, showNext]);

  const contextValue = useMemo(() => ({ open }), [open]);
  const activeItem = activeIndex !== null ? items[activeIndex] : undefined;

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

  return (
    <ConfessionLightboxContext.Provider value={contextValue}>
      {children}

      {opened && activeItem ? (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-[#1d1713]/95 text-[#f8f0e5] backdrop-blur-sm"
          style={{ touchAction: "none", overscrollBehavior: "contain" }}
          role="dialog"
          aria-modal="true"
          aria-label={`图片预览：${activeItem.caption || activeItem.alt}`}
          onClick={(event) => {
            if (gestureHandledRef.current) {
              gestureHandledRef.current = false;
              return;
            }
            if (event.target === event.currentTarget) close();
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
            <span className="text-[11px] tracking-[0.25em] text-white/65 tabular-nums">
              {(activeIndex ?? 0) + 1} / {items.length}
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={close}
              aria-label="关闭图片预览"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <X aria-hidden className="h-5 w-5" />
            </button>
          </div>

          <div
            className="relative min-h-0 flex-1 px-4 sm:px-20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative mx-auto flex h-full w-full items-center justify-center">
              {items.length > 1 ? (
                <button
                  type="button"
                  onClick={showPrev}
                  aria-label="上一张图片"
                  className="absolute top-1/2 left-0 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:-left-14"
                >
                  <ChevronLeft aria-hidden className="h-5 w-5" />
                </button>
              ) : null}
              <div className="relative h-[58vh] w-full max-w-4xl sm:h-[66vh]">
                <LightboxImage item={activeItem} />
              </div>
              {items.length > 1 ? (
                <button
                  type="button"
                  onClick={showNext}
                  aria-label="下一张图片"
                  className="absolute top-1/2 right-0 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:-right-14"
                >
                  <ChevronRight aria-hidden className="h-5 w-5" />
                </button>
              ) : null}
            </div>
          </div>

          <div
            className="mx-auto w-full max-w-2xl px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-center"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-sm leading-7 text-white/90">
              {activeItem.caption?.trim() || activeItem.alt}
            </p>
            {items.length > 1 ? (
              <p className="mt-1 text-[10px] tracking-[0.2em] text-white/45">
                左右滑动 / 拖动切换 · 键盘 ← → · Esc 关闭
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </ConfessionLightboxContext.Provider>
  );
}


/** 铺满父容器的背景照片：放在灯箱 Provider 内即可点击查看大图 */
export function ConfessionBackgroundImage({
  image,
  sizes = "100vw",
  priority = false,
  className = "object-cover",
}: {
  image: ConfessionImage;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const lightbox = useConfessionLightbox();
  if (image.show === false || !image.src) return null;
  const photo = (
    <Image
      src={image.src}
      alt={image.alt}
      fill
      priority={priority}
      unoptimized
      sizes={sizes}
      className={className}
      style={{ objectPosition: image.position ?? "50% 50%" }}
    />
  );
  if (!lightbox) return photo;
  return (
    <button
      type="button"
      onClick={() => lightbox.open(image.src)}
      aria-label={`查看大图：${image.alt}`}
      className="relative block h-full w-full cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
    >
      {photo}
    </button>
  );
}

export function collectConfessionLightboxItems(
  images: Record<string, ConfessionImage | ConfessionImage[] | undefined>,
): ConfessionLightboxItem[] {
  const ordered: ConfessionImage[] = [];
  const push = (value: ConfessionImage | ConfessionImage[] | undefined) => {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item) ordered.push(item);
      }
    } else if (value) {
      ordered.push(value);
    }
  };
  push(images.opening);
  push(images.firstMeeting);
  push(images.firstMeetingExtra);
  push(images.parkWalk);
  push(images.seaside);
  push(images.starry);
  push(images.momentExtras);
  push(images.rose);
  push(images.letter);
  push(images.preparation);
  push(images.bouquet);
  push(images.surprise);
  push(images.courage);
  push(images.confession);

  const seen = new Set<string>();
  const items: ConfessionLightboxItem[] = [];
  for (const image of ordered) {
    const src = image.src?.trim();
    if (!src || image.show === false || seen.has(src)) continue;
    seen.add(src);
    items.push({ src, alt: image.alt || "照片", caption: image.caption });
  }
  return items;
}
