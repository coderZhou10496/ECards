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
  type CSSProperties,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, Film, X } from "lucide-react";

export type CinematicLightboxItem = {
  src: string;
  alt: string;
  caption?: string;
};

type CinematicLightboxContextValue = {
  open: (src: string) => void;
};

const CinematicLightboxContext = createContext<CinematicLightboxContextValue | null>(null);

const RATIO_CLASS = {
  landscape: "aspect-[16/9]",
  portrait: "aspect-[9/16]",
  none: "",
} as const;

export function CinematicImagePlaceholder({ label = "画面暂未载入" }: { label?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="absolute inset-0 flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_50%_35%,#2b211d_0%,#141010_75%)] text-[#9d8670]"
    >
      <Film aria-hidden className="h-6 w-6 opacity-60" />
      <span className="text-[10px] tracking-[0.22em] uppercase">{label}</span>
    </div>
  );
}

/**
 * 电影剧照图片组件：保持原图横竖比例，带胶片细边框，点击打开统一灯箱，加载失败显示深色占位。
 */
export function CinematicImage({
  src,
  alt,
  caption,
  ratio = "landscape",
  sizes,
  priority = false,
  fullWidth = true,
  className = "",
  imageClassName = "",
  style,
}: {
  src: string;
  alt: string;
  caption?: string;
  ratio?: keyof typeof RATIO_CLASS;
  sizes?: string;
  priority?: boolean;
  fullWidth?: boolean;
  className?: string;
  imageClassName?: string;
  style?: CSSProperties;
}) {
  const context = useContext(CinematicLightboxContext);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  const content = (
    <>
      {failed ? (
        <CinematicImagePlaceholder />
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          priority={priority}
          loading={priority ? undefined : "lazy"}
          sizes={sizes ?? "(max-width: 768px) 100vw, 50vw"}
          className={`object-cover ${imageClassName}`}
          onError={() => setFailedSrc(src)}
        />
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1/3 bg-gradient-to-t from-black/45 to-transparent opacity-70"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-2.5 left-2.5 z-10 h-2.5 w-2.5 border-t border-l border-[#f3e7d6]/35"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 h-2.5 w-2.5 border-r border-b border-[#f3e7d6]/35"
      />
    </>
  );

  const wrapperClass = `relative block ${fullWidth ? "w-full" : ""} overflow-hidden border border-[#3a2d27]/90 bg-[#151110] ${RATIO_CLASS[ratio]} ${className}`;

  if (!context) {
    return (
      <div className={wrapperClass} style={style}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => context.open(src)}
      aria-label={`查看大图：${caption || alt}`}
      className={`group cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cinematic-accent,#C9A875)] ${wrapperClass}`}
      style={style}
    >
      {content}
    </button>
  );
}

function LightboxImageError({ src, alt }: { src: string; alt: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) {
    return (
      <div className="relative h-full w-full">
        <CinematicImagePlaceholder />
      </div>
    );
  }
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

/**
 * 深色电影风灯箱：打开 / 关闭 / 上一张 / 下一张，桌面方向键与 Esc，手机左右滑动；
 * 打开时锁定背景滚动，关闭后恢复；支持键盘焦点与 aria 语义。
 */
export function CinematicLightboxProvider({
  items,
  children,
}: {
  items: CinematicLightboxItem[];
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
    <CinematicLightboxContext.Provider value={contextValue}>
      {children}

      {opened && activeItem ? (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-[#060505]/96 text-[#f4ece2] backdrop-blur-md"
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
          <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 sm:px-8">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-[#c9a875]/60" aria-hidden />
              <span className="font-serif text-[11px] tracking-[0.32em] text-[#d8c3a4] tabular-nums">
                {(activeIndex ?? 0) + 1} / {items.length}
              </span>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                close();
              }}
              aria-label="关闭图片预览"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f3e7d6]/15 bg-white/5 text-[#f3e7d6] transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A875]"
            >
              <X aria-hidden className="h-5 w-5" />
            </button>
          </div>

          <div
            className="relative min-h-0 flex-1 px-4 sm:px-20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative mx-auto h-full max-h-[76dvh] w-full max-w-5xl">
              <button
                type="button"
                onClick={showPrev}
                aria-label="上一张图片"
                className="absolute top-1/2 left-0 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-[#f3e7d6]/15 bg-black/45 text-[#f3e7d6] backdrop-blur transition-colors hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A875] sm:-left-14"
              >
                <ChevronLeft aria-hidden className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={showNext}
                aria-label="下一张图片"
                className="absolute top-1/2 right-0 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-[#f3e7d6]/15 bg-black/45 text-[#f3e7d6] backdrop-blur transition-colors hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A875] sm:-right-14"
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
              <p className="font-serif text-sm leading-7 text-[#f5ede3]/90">{activeItem.caption}</p>
            ) : null}
            <p className="mt-1.5 text-[10px] tracking-[0.22em] text-[#f5ede3]/40">
              手机可左右滑动 · 键盘 ← → 切换 · Esc 关闭
            </p>
          </div>
        </div>
      ) : null}
    </CinematicLightboxContext.Provider>
  );
}
