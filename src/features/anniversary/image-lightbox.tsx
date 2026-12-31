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
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, ImageOff, Maximize2, X } from "lucide-react";
import type { AnniversaryImageRatio } from "./anniversary-config";

export type LightboxItem = {
  src: string;
  alt: string;
  caption?: string;
};

type LightboxContextValue = {
  open: (src: string) => void;
};

const LightboxContext = createContext<LightboxContextValue | null>(null);

const RATIO_CLASS: Record<AnniversaryImageRatio, string> = {
  landscape: "aspect-[16/9]",
  portrait: "aspect-[9/16]",
};

/** 图片加载失败时的暖色占位，避免出现破图图标 */
export function ImagePlaceholder({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="absolute inset-0 grid place-items-center bg-[linear-gradient(135deg,#efe2d2,#e4d2be)] text-[#8d725d]"
      role="img"
      aria-label="图片暂时无法显示"
    >
      <div className="flex flex-col items-center gap-2 px-4 text-center">
        <ImageOff aria-hidden className={compact ? "h-5 w-5" : "h-7 w-7"} />
        {compact ? null : <span className="text-[11px] leading-5">图片暂时无法显示</span>}
      </div>
    </div>
  );
}

/** 带加载失败占位的普通图片（父容器需为 relative 且有尺寸） */
export function SafeImage({
  src,
  alt,
  priority = false,
  sizes = "(max-width: 768px) 100vw, 50vw",
  className = "object-cover",
}: {
  src: string;
  alt: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  if (failed) return <ImagePlaceholder compact />;

  return (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      priority={priority}
      loading={priority ? undefined : "lazy"}
      sizes={sizes}
      className={className}
      onError={() => setFailedSrc(src)}
    />
  );
}

/** 可点击放大的图片按钮：比例按素材真实横竖方向设置，避免人物主体被裁切 */
export function LightboxImage({
  src,
  alt,
  caption,
  ratio,
  priority = false,
  sizes,
  className = "",
  imageClassName = "object-cover",
}: {
  src: string;
  alt: string;
  caption?: string;
  ratio: AnniversaryImageRatio;
  priority?: boolean;
  sizes?: string;
  className?: string;
  imageClassName?: string;
}) {
  const context = useContext(LightboxContext);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  const content = (
    <>
      {failed ? (
        <ImagePlaceholder />
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          priority={priority}
          loading={priority ? undefined : "lazy"}
          sizes={sizes ?? "(max-width: 768px) 100vw, 50vw"}
          className={`${imageClassName} transition-transform duration-700 ease-out group-hover:scale-[1.025]`}
          onError={() => setFailedSrc(src)}
        />
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white/90 opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </span>
    </>
  );

  if (!context) {
    return (
      <div className={`relative overflow-hidden bg-[#eadfce] ${RATIO_CLASS[ratio]} ${className}`}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => context.open(src)}
      aria-label={`查看大图${caption ? `：${caption}` : `：${alt}`}`}
      className={`group relative block w-full cursor-zoom-in overflow-hidden bg-[#eadfce] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8665a] ${RATIO_CLASS[ratio]} ${className}`}
    >
      {content}
    </button>
  );
}

function LightboxImageError({ src, alt }: { src: string; alt: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) return <ImagePlaceholder />;
  return (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      priority
      sizes="92vw"
      className="object-contain"
      onError={() => setFailedSrc(src)}
    />
  );
}

/** 图片灯箱：支持关闭、上一张/下一张、桌面方向键与 Esc、手机左右滑动；打开时锁定背景滚动 */
export function AnniversaryLightboxProvider({
  items,
  children,
}: {
  items: LightboxItem[];
  children: ReactNode;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const touchStartX = useRef<number | null>(null);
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

  return (
    <LightboxContext.Provider value={contextValue}>
      {children}

      {opened && activeItem ? (
        <div
          className="fixed inset-0 z-[80] flex flex-col bg-[#1d1713]/94 text-[#f8f0e5] backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`图片预览：${activeItem.caption || activeItem.alt}`}
          onClick={close}
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const start = touchStartX.current;
            const end = event.changedTouches[0]?.clientX ?? null;
            touchStartX.current = null;
            if (start === null || end === null) return;
            const delta = end - start;
            if (Math.abs(delta) > 45) {
              if (delta < 0) showNext();
              else showPrev();
            }
          }}
        >
          <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 sm:px-6">
            <span className="text-[11px] tracking-[0.25em] text-white/60 tabular-nums">
              {(activeIndex ?? 0) + 1} / {items.length}
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                close();
              }}
              aria-label="关闭图片预览"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <X aria-hidden className="h-5 w-5" />
            </button>
          </div>

          <div
            className="relative min-h-0 flex-1 px-4 sm:px-20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative mx-auto h-full max-h-[74dvh] w-full max-w-5xl">
              <button
                type="button"
                onClick={showPrev}
                aria-label="上一张图片"
                className="absolute top-1/2 left-0 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur transition-colors hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:-left-14"
              >
                <ChevronLeft aria-hidden className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={showNext}
                aria-label="下一张图片"
                className="absolute top-1/2 right-0 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur transition-colors hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:-right-14"
              >
                <ChevronRight aria-hidden className="h-5 w-5" />
              </button>
              <LightboxImageError src={activeItem.src} alt={activeItem.alt} />
            </div>
          </div>

          <div
            className="mx-auto w-full max-w-2xl px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-center"
            onClick={(event) => event.stopPropagation()}
          >
            {activeItem.caption ? (
              <p className="font-serif text-sm leading-7 text-white/90">{activeItem.caption}</p>
            ) : null}
            <p className="mt-1 text-[10px] tracking-[0.2em] text-white/45">
              手机可左右滑动 · 键盘 ← → 切换 · Esc 关闭
            </p>
          </div>
        </div>
      ) : null}
    </LightboxContext.Provider>
  );
}
