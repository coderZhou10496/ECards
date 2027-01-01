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
import { ChevronLeft, ChevronRight, ImageOff, X } from "lucide-react";
import type { LetterImage } from "./letter-config";

export type LetterLightboxItem = LetterImage & { caption?: string };

type LetterLightboxContextValue = {
  open: (src: string) => void;
};

const LetterLightboxContext = createContext<LetterLightboxContextValue | null>(null);

/** 纸张风格占位：图片地址无效或加载失败时保持版面完整 */
export function LetterPhotoPlaceholder({ label = "照片暂未载入" }: { label?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="absolute inset-0 flex h-full w-full flex-col items-center justify-center gap-2 bg-[linear-gradient(135deg,#f3eadb_0%,#eadcc9_100%)] text-[#8c7f73]"
    >
      <ImageOff aria-hidden className="h-6 w-6 opacity-60" />
      <span className="text-[10px] tracking-[0.22em]">{label}</span>
    </div>
  );
}

type LetterPhotoProps = {
  image: LetterImage;
  /** 外框样式：胶带 / 相纸 / 邮票 / 回形针 / 明信片 */
  frame?: "tape" | "paper" | "stamp" | "clip" | "postcard" | "none";
  /** Tailwind 比例类，如 aspect-[4/5]；不传则由外部容器决定 */
  aspectClass?: string;
  sizes?: string;
  priority?: boolean;
  caption?: string;
  className?: string;
  imageClassName?: string;
  style?: CSSProperties;
  /** 无灯箱上下文时是否仍可展示（默认 true） */
  clickable?: boolean;
};

const FRAME_CLASS: Record<NonNullable<LetterPhotoProps["frame"]>, string> = {
  tape: "border border-[#e6d8c4] bg-[#fffdf8] p-2 shadow-[0_18px_40px_-24px_rgba(81,70,61,0.55)]",
  paper: "border border-[#e2d2bc] bg-[#fffdf9] p-2.5 shadow-[0_22px_48px_-26px_rgba(81,70,61,0.55)]",
  stamp:
    "border-[3px] border-dashed border-[#d9c5ac] bg-[#fffdf8] p-2 shadow-[0_14px_32px_-20px_rgba(81,70,61,0.5)]",
  clip: "border border-[#e6d8c4] bg-[#fffdf8] p-2.5 shadow-[0_18px_40px_-24px_rgba(81,70,61,0.55)]",
  postcard: "border border-[#e3d3bd] bg-[#fffdf8] p-2 shadow-[0_22px_46px_-28px_rgba(81,70,61,0.5)]",
  none: "border border-[#e6d8c4] bg-[#f3ebdd]",
};

/**
 * 信件里的照片：像夹在信纸中的生活照，支持不同纸质相框、失败占位与统一灯箱。
 */
export function LetterPhoto({
  image,
  frame = "tape",
  aspectClass = "aspect-[16/10]",
  sizes = "(max-width: 768px) 100vw, 55vw",
  priority = false,
  caption,
  className = "",
  imageClassName = "",
  style,
  clickable = true,
}: LetterPhotoProps) {
  const context = useContext(LetterLightboxContext);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === image.src;
  if (image.show === false) return null;

  const inner = (
    <>
      {failed ? (
        <LetterPhotoPlaceholder />
      ) : (
        <Image
          src={image.src}
          alt={image.alt}
          fill
          unoptimized
          priority={priority}
          loading={priority ? undefined : "lazy"}
          sizes={sizes}
          className={`object-cover ${imageClassName}`}
          style={{ objectPosition: image.position ?? "50% 50%" }}
          onError={() => setFailedSrc(image.src)}
        />
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 border border-white/35 mix-blend-soft-light"
      />
    </>
  );

  const wrapperClass = `relative block w-full overflow-hidden ${FRAME_CLASS[frame]} ${aspectClass} ${className}`;

  if (!clickable || !context || failed) {
    return (
      <div className={wrapperClass} style={style}>
        {inner}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => context.open(image.src)}
      aria-label={`查看大图：${image.alt}`}
      className={`group cursor-zoom-in text-left transition-transform duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--letter-accent,#9B625D)] ${wrapperClass}`}
      style={style}
    >
      {inner}
      {frame === "tape" ? (
        <>
          <span aria-hidden className="letter-tape -top-3 left-1/2 -translate-x-1/2 -rotate-3" />
        </>
      ) : null}
      {frame === "clip" ? (
        <span aria-hidden className="letter-clip -top-4 right-5" />
      ) : null}
      {frame === "stamp" ? (
        <span
          aria-hidden
          className="letter-hand pointer-events-none absolute right-2 bottom-2 rounded-sm border border-[var(--letter-accent)]/40 bg-[#fffdf8]/90 px-2 py-0.5 text-[9px] tracking-[0.16em] text-[var(--letter-accent)]"
        >
          {caption ?? "MEMORY"}
        </span>
      ) : null}
    </button>
  );
}

function LightboxPhoto({
  item,
}: {
  item: LetterLightboxItem;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === item.src) {
    return (
      <div className="relative aspect-[4/3] w-full max-w-xl">
        <LetterPhotoPlaceholder label="照片暂未载入" />
      </div>
    );
  }
  return (
    <div className="relative h-[58vh] w-full max-w-4xl sm:h-[66vh]">
      <Image
        src={item.src}
        alt={item.alt}
        fill
        unoptimized
        priority
        sizes="90vw"
        className="object-contain drop-shadow-[0_24px_50px_rgba(30,20,14,0.45)]"
        onError={() => setFailedSrc(item.src)}
      />
    </div>
  );
}

/**
 * 信笺风图片灯箱：关闭 / 上一张 / 下一张；桌面方向键与 Esc；手机左右滑动；
 * 打开时锁定背景滚动，关闭后恢复并把焦点还给触发图片。
 */
export function LetterLightboxProvider({
  items,
  children,
}: {
  items: LetterLightboxItem[];
  children: ReactNode;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const mouseDragRef = useRef<{ x: number; y: number } | null>(null);
  const gestureHandledRef = useRef(false);
  const opened = activeIndex !== null;

  const open = useCallback(
    (src: string) => {
      triggerRef.current =
        typeof document !== "undefined" && document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      const index = items.findIndex((item) => item.src === src);
      setActiveIndex(index >= 0 ? index : 0);
    },
    [items],
  );

  const close = useCallback(() => {
    setActiveIndex(null);
    const trigger = triggerRef.current;
    triggerRef.current = null;
    window.requestAnimationFrame(() => {
      if (trigger && document.contains(trigger)) trigger.focus();
    });
  }, []);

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
    <LetterLightboxContext.Provider value={contextValue}>
      {children}

      {opened && activeItem ? (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-[#2f2620]/94 text-[#fbf3e7] backdrop-blur-sm"
          style={{ touchAction: "none", overscrollBehavior: "contain" }}
          role="dialog"
          aria-modal="true"
          aria-label={`图片预览：${activeItem.alt}`}
          onClick={(event) => {
            if (gestureHandledRef.current) {
              gestureHandledRef.current = false;
              return;
            }
            if (event.target === event.currentTarget) close();
          }}
          onTouchStart={(event) => {
            const touch = event.touches[0];
            touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
            gestureHandledRef.current = false;
          }}
          onTouchMove={(event) => {
            const start = touchStartRef.current;
            const touch = event.touches[0];
            if (!start || !touch) return;
            const dx = touch.clientX - start.x;
            const dy = touch.clientY - start.y;
            if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) && event.cancelable) {
              event.preventDefault();
            }
          }}
          onTouchEnd={(event) => {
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
          }}
          onTouchCancel={() => {
            touchStartRef.current = null;
          }}
          onMouseDown={(event) => {
            if (event.button !== 0) return;
            if ((event.target as HTMLElement).closest("button")) return;
            mouseDragRef.current = { x: event.clientX, y: event.clientY };
          }}
          onMouseUp={(event) => {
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
          }}
        >
          <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 sm:px-8">
            <span className="font-serif text-xs tracking-[0.32em] text-[#eadbc5] tabular-nums">
              {String((activeIndex ?? 0) + 1).padStart(2, "0")} /{" "}
              {String(items.length).padStart(2, "0")}
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                close();
              }}
              aria-label="关闭图片预览"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#fbf3e7] transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d7b5ae]"
            >
              <X aria-hidden className="h-5 w-5" />
            </button>
          </div>

          <div
            className="relative min-h-0 flex-1 px-4 sm:px-20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative mx-auto flex h-full w-full items-center justify-center">
              <button
                type="button"
                onClick={showPrev}
                aria-label="上一张图片"
                className="absolute top-1/2 left-0 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/25 text-[#fbf3e7] hover:bg-black/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d7b5ae] sm:-left-14"
              >
                <ChevronLeft aria-hidden className="h-5 w-5" />
              </button>
              <div className="rotate-[-0.4deg] border border-[#e6d8c4]/50 bg-[#fffdf8] p-2 shadow-[0_30px_70px_-24px_rgba(0,0,0,0.65)] sm:p-3">
                <LightboxPhoto item={activeItem} />
              </div>
              <button
                type="button"
                onClick={showNext}
                aria-label="下一张图片"
                className="absolute top-1/2 right-0 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/25 text-[#fbf3e7] hover:bg-black/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d7b5ae] sm:-right-14"
              >
                <ChevronRight aria-hidden className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div
            className="mx-auto w-full max-w-2xl px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-center"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-sm leading-7 text-[#fbf3e7]/90">{activeItem.alt}</p>
            <p className="mt-1 text-[10px] tracking-[0.22em] text-[#fbf3e7]/45">
              手机可左右滑动 · 键盘 ← → 切换 · Esc 关闭
            </p>
          </div>
        </div>
      ) : null}
    </LetterLightboxContext.Provider>
  );
}