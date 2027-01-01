"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ArrowUp,
  CalendarHeart,
  ChevronDown,
  Heart,
  Mail,
} from "lucide-react";
import { MusicStyleIcon } from "@/features/music/music-button-icons";
import {
  resolveConfessionConfig,
  type ConfessionImage,
  type ConfessionPageConfig,
} from "./confession-config";
import {
  collectConfessionLightboxItems,
  ConfessionBackgroundImage,
  ConfessionLightboxProvider,
  useConfessionLightbox,
} from "./confession-lightbox";

type ResponseState = "pending" | "accepted" | "thinking";
type AnniversaryStage = "invite" | "picking" | "saved" | "skipped";

const CHAPTERS = [
  { id: "hero", label: "开场" },
  { id: "meeting", label: "相遇" },
  { id: "moments", label: "心动" },
  { id: "feelings", label: "心意" },
  { id: "letter", label: "信件" },
  { id: "preparation", label: "准备" },
  { id: "confession", label: "告白" },
  { id: "ending", label: "回应" },
] as const;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function scrollToId(id: string) {
  if (typeof document === "undefined") return;
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    block: "start",
  });
}

/** 本地时区的今天，格式 YYYY-MM-DD，作为日期选择器的默认值 */
function todayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** 把 YYYY-MM-DD 格式化为 YYYY年MM月DD日 */
function formatAnniversaryDate(date: string): string {
  const [year, month, day] = date.split("-");
  if (!year || !month || !day) return date;
  return `${year}年${month.padStart(2, "0")}月${day.padStart(2, "0")}日`;
}

/** 滚动进入视口时淡入上移的容器；尊重「减少动态效果」由 CSS 强制可见 */
function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    // 减少动态效果时由 CSS 强制显示，无需额外状态
    if (prefersReducedMotion()) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`confession-reveal ${visible ? "is-visible" : ""} ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

function ChapterProgress({
  progress,
  activeIndex,
  onNavigate,
}: {
  progress: number;
  activeIndex: number;
  onNavigate: (id: string) => void;
}) {
  return (
    <>
      <div
        aria-hidden
        className="fixed inset-x-0 top-0 z-50 h-[3px] bg-[#2e2623]/5"
      >
        <div
          className="h-full bg-[var(--cf-accent)] transition-[width] duration-150 ease-out"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <nav
        aria-label="章节进度"
        className="fixed right-3 top-3 z-40 rounded-full border border-white/50 bg-white/75 px-3 py-1 text-[10px] tracking-[0.12em] text-[var(--cf-text)] shadow-sm backdrop-blur lg:hidden"
      >
        <span className="tabular-nums">
          {String(activeIndex + 1).padStart(2, "0")} / {String(CHAPTERS.length).padStart(2, "0")}
        </span>
        <span className="ml-1.5 text-[var(--cf-muted)]">{CHAPTERS[activeIndex]?.label ?? ""}</span>
      </nav>

      <nav
        aria-label="章节导航"
        className="fixed right-5 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex"
      >
        {CHAPTERS.map((chapter, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => onNavigate(chapter.id)}
              aria-label={`跳转到${chapter.label}`}
              aria-current={active ? "true" : undefined}
              className="group relative grid h-6 w-6 place-items-center focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span
                className={`block rounded-full transition-all duration-300 ${
                  active
                    ? "h-2.5 w-2.5 bg-[var(--cf-accent)] shadow-[0_0_0_4px_rgba(183,110,121,0.16)]"
                    : "h-1.5 w-1.5 bg-[#2e2623]/25 group-hover:bg-[var(--cf-accent)]/60"
                }`}
              />
              <span className="pointer-events-none absolute right-7 whitespace-nowrap rounded-full bg-[#2e2623]/85 px-2.5 py-1 text-[10px] tracking-wider text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                {String(index + 1).padStart(2, "0")} · {chapter.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

const PETAL_PRESETS = [
  { left: "6%", size: 10, duration: 15, delay: 0, opacity: 0.6 },
  { left: "18%", size: 14, duration: 19, delay: 4, opacity: 0.45 },
  { left: "31%", size: 8, duration: 17, delay: 8, opacity: 0.55 },
  { left: "44%", size: 12, duration: 21, delay: 2, opacity: 0.4 },
  { left: "58%", size: 9, duration: 16, delay: 6, opacity: 0.55 },
  { left: "71%", size: 13, duration: 20, delay: 10, opacity: 0.42 },
  { left: "84%", size: 10, duration: 18, delay: 3, opacity: 0.55 },
  { left: "93%", size: 8, duration: 14, delay: 7, opacity: 0.5 },
];

function Petals() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {PETAL_PRESETS.map((petal, index) => (
        <span
          key={index}
          className="confession-petal"
          style={{
            left: petal.left,
            width: petal.size,
            height: petal.size * 1.35,
            opacity: petal.opacity,
            animationDuration: `${petal.duration}s`,
            animationDelay: `-${petal.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

const HEART_PRESETS = [
  { left: "8%", delay: 0, duration: 2.8, drift: "10px", size: 14 },
  { left: "18%", delay: 0.35, duration: 3.2, drift: "-14px", size: 10 },
  { left: "29%", delay: 0.1, duration: 2.6, drift: "8px", size: 16 },
  { left: "40%", delay: 0.5, duration: 3, drift: "-6px", size: 11 },
  { left: "52%", delay: 0.2, duration: 2.9, drift: "12px", size: 13 },
  { left: "63%", delay: 0.6, duration: 3.1, drift: "-10px", size: 10 },
  { left: "74%", delay: 0.15, duration: 2.7, drift: "6px", size: 15 },
  { left: "86%", delay: 0.45, duration: 3, drift: "-12px", size: 11 },
];

function CelebratingHearts() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {HEART_PRESETS.map((heart, index) => (
        <span
          key={index}
          className="confession-heart absolute bottom-0 text-[#f3c4c8]"
          style={
            {
              left: heart.left,
              "--drift": heart.drift,
              animationDelay: `${heart.delay}s`,
              animationDuration: `${heart.duration}s`,
            } as CSSProperties
          }
        >
          <Heart
            style={{ width: heart.size, height: heart.size }}
            fill="currentColor"
            strokeWidth={1.5}
          />
        </span>
      ))}
    </div>
  );
}

const CELEBRATION_PETAL_PRESETS = [
  { left: "5%", size: 10, duration: 5.4, delay: 0, opacity: 0.85 },
  { left: "13%", size: 14, duration: 6.2, delay: 0.5, opacity: 0.7 },
  { left: "23%", size: 9, duration: 5.8, delay: 1.1, opacity: 0.8 },
  { left: "34%", size: 12, duration: 6.6, delay: 0.2, opacity: 0.65 },
  { left: "46%", size: 10, duration: 5.6, delay: 0.8, opacity: 0.8 },
  { left: "57%", size: 13, duration: 6.4, delay: 0.4, opacity: 0.65 },
  { left: "69%", size: 9, duration: 5.2, delay: 1.2, opacity: 0.8 },
  { left: "78%", size: 12, duration: 6.1, delay: 0.1, opacity: 0.7 },
  { left: "89%", size: 10, duration: 5.7, delay: 0.7, opacity: 0.8 },
  { left: "96%", size: 8, duration: 5.3, delay: 1.4, opacity: 0.7 },
];

/** 告白成功时短暂飘落的花瓣，播完即停，不持续打扰 */
function CelebratingPetals() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {CELEBRATION_PETAL_PRESETS.map((petal, index) => (
        <span
          key={index}
          className="confession-petal"
          style={{
            left: petal.left,
            width: petal.size,
            height: petal.size * 1.35,
            opacity: petal.opacity,
            animationDuration: `${petal.duration}s`,
            animationDelay: `${petal.delay}s`,
            animationIterationCount: 1,
            animationFillMode: "both",
          }}
        />
      ))}
    </div>
  );
}

function Paragraphs({
  paragraphs,
  className = "",
}: {
  paragraphs: string[];
  className?: string;
}) {
  return (
    <div className={className}>
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="whitespace-pre-wrap">
          {paragraph}
        </p>
      ))}
    </div>
  );
}

function PhotoCard({
  image,
  className = "",
  aspectClass = "aspect-[16/10]",
  sizes = "(max-width: 768px) 100vw, 60vw",
  priority = false,
  zoom = false,
}: {
  image: ConfessionImage;
  className?: string;
  aspectClass?: string;
  sizes?: string;
  priority?: boolean;
  zoom?: boolean;
}) {
  const lightbox = useConfessionLightbox();
  if (image.show === false || !image.src) return null;
  const caption = image.caption?.trim();
  const photo = (
    <Image
      src={image.src}
      alt={image.alt}
      fill
      unoptimized
      priority={priority}
      sizes={sizes}
      className={`object-cover ${zoom ? "confession-slow-zoom" : ""}`}
      style={{ objectPosition: image.position ?? "50% 50%" }}
    />
  );
  return (
    <figure className={className}>
      <div
        className={`relative overflow-hidden rounded-[24px] bg-[#eadfd4] shadow-[0_28px_60px_-38px_rgba(80,50,35,0.55)] ${aspectClass}`}
      >
        {lightbox ? (
          <button
            type="button"
            onClick={() => lightbox.open(image.src)}
            aria-label={`查看大图：${image.alt}`}
            className="group absolute inset-0 block h-full w-full cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent)]"
          >
            {photo}
          </button>
        ) : (
          photo
        )}
      </div>
      {caption ? (
        <figcaption className="text-muted mt-3 text-center text-xs leading-6">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function ConfessionExperience({
  config,
  showcaseBadge,
}: {
  config: ConfessionPageConfig;
  /** 模板示例页顶部的轻提示文案；正式客户页不传 */
  showcaseBadge?: string;
}) {
  const resolved = useMemo(() => resolveConfessionConfig(config), [config]);
  const { theme, images, copy, options } = resolved;
  const lightboxItems = useMemo(() => collectConfessionLightboxItems(images), [images]);
  const accepted = copy.ending.accepted;
  const thinking = copy.ending.thinking;

  // 固定章节顺序：hero / meeting / moments / feelings / letter / preparation / confession / ending
  const meetingImages = [
    images.firstMeeting,
    ...(images.firstMeetingExtra ? [images.firstMeetingExtra] : []),
  ].filter((image) => image.show !== false && image.src);
  const momentImages: ConfessionImage[] = [
    images.parkWalk,
    images.seaside,
    images.starry,
    ...(images.momentExtras ?? []),
  ];
  const momentPairs = momentImages
    .map((image, index) => ({ image, item: copy.moments.items[index] }))
    .filter(({ image }) => Boolean(image.src.trim()));
  const preparationImages: ConfessionImage[] = [
    images.preparation,
    images.bouquet,
    images.surprise,
  ];

  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicHint, setMusicHint] = useState<string | null>(null);
  const [letterExpanded, setLetterExpanded] = useState(false);
  const [response, setResponse] = useState<ResponseState>("pending");
  const [petalsOn, setPetalsOn] = useState(true);
  const [anniversaryStage, setAnniversaryStage] = useState<AnniversaryStage>("invite");
  const [anniversaryDate, setAnniversaryDate] = useState("");
  const [progress, setProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const audioRef = useRef<HTMLAudioElement>(null);
  const letterBodyRef = useRef<HTMLDivElement>(null);
  const endingRef = useRef<HTMLElement>(null);

  const musicUrl = (theme.musicUrl ?? "").trim();
  const hasMusic = Boolean(options.showMusic && musicUrl);

  const rootStyle = {
    "--cf-accent": theme.accentColor,
    "--cf-accent-deep": theme.accentDeepColor,
    "--cf-bg": theme.backgroundColor,
    "--cf-text": theme.textColor,
    "--cf-muted": theme.mutedColor,
  } as CSSProperties;

  // 顶部进度条 + 当前章节 + 记录用户是否手动关闭过花瓣
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);

      let current = 0;
      const line = window.innerHeight * 0.45;
      for (let i = 0; i < CHAPTERS.length; i += 1) {
        const chapterId = CHAPTERS[i]?.id;
        const el = chapterId ? document.getElementById(chapterId) : null;
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.height > 0 && rect.top <= line) current = i;
      }
      setActiveIndex(current);
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // 音乐播放失败时的轻提示自动消失，不阻断浏览
  useEffect(() => {
    if (!musicHint) return;
    const timer = window.setTimeout(() => setMusicHint(null), 4000);
    return () => window.clearTimeout(timer);
  }, [musicHint]);

  const playMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      const promise = audio.play();
      if (promise && typeof promise.catch === "function") {
        promise
          .then(() => {
            setMusicPlaying(true);
            setMusicHint(null);
          })
          .catch(() => {
            setMusicPlaying(false);
            setMusicHint("点击右下角音乐按钮即可播放");
          });
      } else {
        setMusicPlaying(true);
      }
    } catch {
      setMusicPlaying(false);
      setMusicHint("点击右下角音乐按钮即可播放");
    }
  }, []);

  const toggleMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (musicPlaying && !audio.paused) {
      audio.pause();
      setMusicPlaying(false);
      return;
    }
    playMusic();
  }, [musicPlaying, playMusic]);

  const navigateToChapter = useCallback(
    (id: string) => {
      if (id === "ending" && response === "pending") {
        scrollToId("confession");
        return;
      }
      scrollToId(id);
    },
    [response],
  );

  const handleStart = useCallback(() => {
    scrollToId("meeting");
  }, []);

  const toggleLetter = useCallback(() => {
    const next = !letterExpanded;
    setLetterExpanded(next);
    if (next) {
      window.setTimeout(() => {
        const node = letterBodyRef.current;
        if (!node) return;
        const rect = node.getBoundingClientRect();
        if (rect.top < 0 || rect.top > window.innerHeight * 0.78) {
          node.scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
            block: "start",
          });
        }
      }, 260);
    }
  }, [letterExpanded]);

  const chooseResponse = useCallback((next: "accepted" | "thinking") => {
    setResponse(next);
    if (next === "accepted") {
      setAnniversaryStage("invite");
      setAnniversaryDate("");
    }
    window.setTimeout(() => {
      const node = endingRef.current;
      if (!node) return;
      window.requestAnimationFrame(() => {
        node.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "start",
        });
      });
    }, 80);
  }, [setAnniversaryDate]);

  const backToStart = useCallback(
    (resetResponse: boolean) => {
      if (resetResponse) {
        setResponse("pending");
        setLetterExpanded(false);
        setAnniversaryStage("invite");
        setAnniversaryDate("");
      }
      scrollToId("hero");
    },
    [setAnniversaryDate],
  );

  const startAnniversarySetup = useCallback(() => {
    setAnniversaryDate((prev) => prev || todayLocalDate());
    setAnniversaryStage("picking");
  }, [setAnniversaryDate]);

  const skipAnniversary = useCallback(() => {
    setAnniversaryStage("skipped");
  }, []);

  const confirmAnniversary = useCallback(() => {
    if (!anniversaryDate) return;
    setAnniversaryStage("saved");
  }, [anniversaryDate]);

  const primaryButtonClass =
    "inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--cf-accent)] px-8 text-[15px] font-medium tracking-wide text-white shadow-[0_14px_34px_-16px_rgba(150,80,90,0.85)] transition duration-300 hover:bg-[var(--cf-accent-deep)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent-deep)]";
  const secondaryButtonClass =
    "inline-flex min-h-12 items-center justify-center rounded-full border border-[var(--cf-accent)]/35 bg-white/80 px-7 text-[15px] text-[var(--cf-text)] transition duration-300 hover:bg-white hover:border-[var(--cf-accent)]/60 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent)]";

  const labelClass =
    "text-[11px] font-medium uppercase tracking-[0.28em] text-[var(--cf-accent-deep)]";

  return (
    <ConfessionLightboxProvider items={lightboxItems}>
      <div
        style={rootStyle}
        className="min-h-dvh w-full overflow-x-hidden bg-[var(--cf-bg)] font-sans text-[var(--cf-text)] antialiased"
      >
      {hasMusic ? (
        <audio
          ref={audioRef}
          src={musicUrl}
          loop
          preload="none"
          onPlay={() => setMusicPlaying(true)}
          onPause={() => setMusicPlaying(false)}
          onError={() => {
            setMusicPlaying(false);
            setMusicHint("点击右下角音乐按钮即可播放");
          }}
        />
      ) : null}

      {options.showChapterProgress ? (
        <ChapterProgress
          progress={progress}
          activeIndex={activeIndex}
          onNavigate={navigateToChapter}
        />
      ) : null}

      {/* ===================== 01 首页开场 ===================== */}
      <section
        id="hero"
        className="relative flex min-h-[100svh] w-full flex-col justify-end overflow-hidden md:justify-center"
      >
        {showcaseBadge ? (
          <p className="absolute left-4 top-4 z-20 rounded-full border border-white/25 bg-black/45 px-3.5 py-1.5 text-[10px] tracking-wide text-white/90 backdrop-blur md:left-8 md:top-8 md:text-[11px]">
            {showcaseBadge}
          </p>
        ) : null}
        <div className="absolute inset-0">
          <ConfessionBackgroundImage
            image={images.opening}
            sizes="100vw"
            priority
            className="confession-slow-zoom object-cover"
          />
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1d1410]/85 via-[#1d1410]/35 to-[#1d1410]/25 md:bg-gradient-to-r md:from-[#1d1410]/75 md:via-[#1d1410]/30 md:to-transparent"
        />
        <div className="relative z-10 mx-auto w-full max-w-[1120px] px-6 pb-16 pt-32 md:px-10 md:py-24">
          <div className="max-w-xl text-[#fbf1e7]">
            <p
              className="confession-hero-item text-[11px] font-medium tracking-[0.34em] text-white/75"
              style={{ animationDelay: "0.05s" }}
            >
              {copy.hero.eyebrow}
            </p>
            <h1
              className="confession-hero-item mt-5 font-serif text-[clamp(2.2rem,7.2vw,4.25rem)] font-normal leading-[1.16] tracking-[0.02em] drop-shadow-[0_2px_18px_rgba(0,0,0,0.25)]"
              style={{ animationDelay: "0.2s" }}
            >
              {copy.hero.title}
            </h1>
            <p
              className="confession-hero-item mt-6 max-w-md whitespace-pre-wrap text-base leading-8 text-white/85"
              style={{ animationDelay: "0.38s" }}
            >
              {copy.hero.subtitle}
            </p>
            <button
              type="button"
              onClick={handleStart}
              className="confession-hero-item mt-9 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#f8ebdd] px-7 text-[15px] font-medium tracking-wide text-[#4a3026] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.55)] transition duration-300 hover:bg-white active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              style={{ animationDelay: "0.56s" }}
            >
              {copy.hero.button}
              <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
            <p
              className="confession-hero-item mt-4 text-xs tracking-wide text-white/65"
              style={{ animationDelay: "0.68s" }}
            >
              {copy.hero.hint}
            </p>
          </div>
        </div>
        <div
          aria-hidden
          className="absolute bottom-7 right-8 hidden items-center gap-2 text-[10px] tracking-[0.32em] text-white/55 md:flex"
        >
          SCROLL
          <ChevronDown className="h-3.5 w-3.5" />
        </div>
      </section>

      {/* ===================== 02 关于相遇 ===================== */}
      <section id="meeting" className="scroll-mt-2">
        <div className="mx-auto grid max-w-[1120px] items-center gap-10 px-6 py-20 md:grid-cols-[1.08fr_0.92fr] md:gap-14 md:px-10 md:py-28">
          <Reveal>
            {meetingImages.length > 1 ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {meetingImages.map((image, index) => (
                  <PhotoCard
                    key={`${image.src}-${index}`}
                    image={image}
                    aspectClass="aspect-[4/5]"
                    sizes="(max-width: 640px) 50vw, 30vw"
                  />
                ))}
              </div>
            ) : meetingImages[0] ? (
              <PhotoCard
                image={meetingImages[0]}
                aspectClass="aspect-[16/11]"
                sizes="(max-width: 768px) 100vw, 55vw"
              />
            ) : null}
          </Reveal>
          <Reveal delay={120}>
            <p className={labelClass}>{copy.meeting.label}</p>
            <h2 className="mt-4 font-serif text-[clamp(1.65rem,3.4vw,2.35rem)] leading-snug">
              {copy.meeting.title}
            </h2>
            <Paragraphs
              paragraphs={copy.meeting.paragraphs}
              className="mt-6 space-y-4 text-base leading-[1.95] text-[var(--cf-muted)]"
            />
            <p
              className="mt-8 border-l-2 pl-4 font-serif text-base leading-8 text-[var(--cf-text)]"
              style={{ borderColor: "var(--cf-accent)" }}
            >
              {copy.meeting.highlight}
            </p>
          </Reveal>
        </div>
      </section>

      {/* ===================== 03 心动瞬间 ===================== */}
      <section id="moments" className="scroll-mt-2 bg-white/50">
        <div className="mx-auto max-w-[1120px] px-6 py-20 md:px-10 md:py-28">
          <Reveal className="max-w-2xl">
            <p className={labelClass}>{copy.moments.label}</p>
            <h2 className="mt-4 font-serif text-[clamp(1.65rem,3.4vw,2.35rem)] leading-snug">
              {copy.moments.title}
            </h2>
          </Reveal>

          <div className="mt-14 space-y-16 md:mt-20 md:space-y-24">
            {momentPairs.map(({ image, item }, index) => {
              const reversed = index % 2 === 1;
              const portrait = index % 2 === 0;
              const paragraphs = item?.paragraphs ?? [];
              const hasText = paragraphs.length > 0;
              return (
                <div
                  key={`${image.src}-${index}`}
                  className="grid items-center gap-8 md:grid-cols-12 md:gap-14"
                >
                  <Reveal
                    className={`${reversed ? "md:order-2" : ""} ${hasText ? "md:col-span-7" : "md:col-span-12"}`}
                  >
                    <PhotoCard
                      image={image}
                      aspectClass={
                        portrait
                          ? "aspect-[4/5] w-full max-w-[430px]"
                          : "aspect-[16/10]"
                      }
                      sizes="(max-width: 768px) 100vw, 55vw"
                      zoom
                    />
                  </Reveal>
                  {hasText ? (
                    <Reveal
                      delay={120}
                      className={`${reversed ? "md:order-1" : ""} md:col-span-5`}
                    >
                      <span
                        aria-hidden
                        className="font-serif text-[42px] leading-none text-[var(--cf-accent)]/25"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Paragraphs
                        paragraphs={paragraphs}
                        className="mt-4 space-y-4 text-base leading-[1.95] text-[var(--cf-muted)]"
                      />
                    </Reveal>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div
            aria-hidden
            className="mt-16 flex items-center justify-center gap-4 md:mt-20"
          >
            <span className="h-px w-16 bg-[var(--cf-accent)]/25" />
            <Heart
              className="h-3.5 w-3.5 text-[var(--cf-accent)]/70"
              fill="currentColor"
            />
            <span className="h-px w-16 bg-[var(--cf-accent)]/25" />
          </div>
        </div>
      </section>

      {/* ===================== 04 我的心意 ===================== */}
      <section id="feelings" className="scroll-mt-2 px-4 py-16 md:px-8 md:py-24">
        <div className="relative mx-auto max-w-[1120px] overflow-hidden rounded-[28px] bg-[#1e1613] text-[#f7ecdf]">
          <div className="absolute inset-0">
            <ConfessionBackgroundImage
              image={images.rose}
              sizes="(max-width: 1200px) 100vw, 1120px"
              className="confession-slow-zoom object-cover"
            />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#170f0c]/92 via-[#170f0c]/50 to-[#170f0c]/20 md:bg-gradient-to-r md:from-[#170f0c]/88 md:via-[#170f0c]/45 md:to-transparent"
          />
          <div className="relative z-10 flex min-h-[660px] flex-col justify-end p-6 pt-56 sm:min-h-[700px] md:min-h-[680px] md:justify-center md:p-14">
            <div className="max-w-xl">
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#f2c4c9]">
                {copy.feelings.label}
              </p>
              <h2 className="mt-4 font-serif text-[clamp(1.65rem,3.6vw,2.45rem)] leading-snug text-[#fbf1e7]">
                {copy.feelings.title}
              </h2>
              <Paragraphs
                paragraphs={copy.feelings.paragraphs}
                className="mt-6 space-y-4 text-base leading-[1.95] text-white/80"
              />
              <p className="mt-7 font-serif text-[clamp(2.1rem,5.4vw,3.1rem)] leading-none tracking-[0.06em] text-[#f6c9ce]">
                {copy.feelings.highlight}
              </p>
              <Paragraphs
                paragraphs={copy.feelings.afterParagraphs}
                className="mt-7 space-y-4 text-base leading-[1.95] text-white/80"
              />
              <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs tracking-wide text-white/90 backdrop-blur">
                <Heart className="h-3.5 w-3.5 text-[#f2c4c9]" fill="currentColor" aria-hidden />
                {copy.feelings.aside}
              </p>
              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => scrollToId("letter")}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full px-1 text-xs tracking-[0.2em] text-white/75 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {copy.feelings.continueHint}
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== 05 写给你的信 ===================== */}
      <section id="letter" className="scroll-mt-2">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-6 py-20 md:grid-cols-[0.85fr_1.15fr] md:items-start md:gap-14 md:px-10 md:py-28">
          <Reveal>
            <PhotoCard
              image={images.letter}
              aspectClass="aspect-[3/4] w-full max-w-[420px]"
              sizes="(max-width: 768px) 100vw, 40vw"
            />
          </Reveal>
          <Reveal delay={120}>
            <p className={labelClass}>{copy.letter.label}</p>
            <h2 className="mt-4 font-serif text-[clamp(1.65rem,3.4vw,2.35rem)] leading-snug">
              {copy.letter.title}
            </h2>
            <p className="mt-4 whitespace-pre-wrap text-base leading-[1.95] text-[var(--cf-muted)]">
              {copy.letter.prompt}
            </p>

            <div className="mt-7 rounded-[24px] border border-[#eadccb] bg-[#fffdf9] p-5 shadow-[0_28px_60px_-42px_rgba(80,50,35,0.5)] md:p-8">
              {!letterExpanded ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <div className="relative grid h-24 w-28 place-items-center">
                    <div className="absolute inset-0 rounded-[14px] border border-[#e7d6c2] bg-[#fbf2e6] shadow-inner" />
                    <div className="absolute inset-x-0 top-0 h-1/2 rounded-t-[14px] border-b border-[#e7d6c2] bg-[#f6e8d7]" />
                    <Heart
                      className="relative z-10 mt-3 h-6 w-6 text-[var(--cf-accent)]"
                      fill="currentColor"
                      aria-hidden
                    />
                  </div>
                  <button
                    type="button"
                    onClick={toggleLetter}
                    aria-expanded={false}
                    aria-controls="confession-letter-body"
                    className={`mt-6 ${primaryButtonClass}`}
                  >
                    <Mail className="mr-2 h-4 w-4" aria-hidden />
                    {copy.letter.openButton}
                  </button>
                </div>
              ) : (
                <div
                  id="confession-letter-body"
                  ref={letterBodyRef}
                  className="confession-letter-open scroll-mt-6"
                >
                  <div className="space-y-4 font-serif text-base leading-[2] text-[var(--cf-text)]">
                    {copy.letter.content.split("\n\n").map((paragraph, index) => (
                      <p key={index} className="whitespace-pre-wrap">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                  <p className="mt-6 text-right text-xs tracking-wide text-[var(--cf-muted)]">
                    {copy.letter.footerNote}
                  </p>
                  <div className="mt-7 flex justify-center">
                    <button
                      type="button"
                      onClick={toggleLetter}
                      aria-expanded
                      aria-controls="confession-letter-body"
                      className={secondaryButtonClass}
                    >
                      {copy.letter.closeButton}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ===================== 06 告白准备 ===================== */}
      <section
        id="preparation"
        className="relative scroll-mt-2 overflow-hidden border-y border-[#eadfd4] bg-[#f4ece2]"
      >
        {options.showPetals && petalsOn ? <Petals /> : null}
        <div className="relative z-10 mx-auto max-w-[1120px] px-6 py-20 md:px-10 md:py-28">
          <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className={labelClass}>{copy.preparation.label}</p>
              <h2 className="mt-4 font-serif text-[clamp(1.65rem,3.4vw,2.35rem)] leading-snug">
                {copy.preparation.title}
              </h2>
            </div>
            {options.showPetals ? (
              <button
                type="button"
                onClick={() => setPetalsOn((prev) => !prev)}
                aria-pressed={petalsOn}
                className="inline-flex min-h-10 shrink-0 items-center justify-center self-start rounded-full border border-[#dfcfbd] bg-white/70 px-4 text-xs tracking-wide text-[var(--cf-muted)] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent)] sm:self-auto"
              >
                {petalsOn ? copy.preparation.petalsOnLabel : copy.preparation.petalsOffLabel}
              </button>
            ) : null}
          </Reveal>

          <div className="mt-12 space-y-16 md:mt-16 md:space-y-20">
            {preparationImages
              .map((image, index) => ({
                image,
                paragraphs: copy.preparation.items[index]?.paragraphs ?? [],
              }))
              .filter(({ image }) => Boolean(image.src.trim()))
              .map(({ image, paragraphs }, index) => {
              const reversed = index === 1;
              const square = index === 1;
              return (
                <div
                  key={index}
                  className="grid items-center gap-8 md:grid-cols-12 md:gap-14"
                >
                  <Reveal
                    className={`${reversed ? "md:order-2" : ""} md:col-span-7`}
                  >
                    <PhotoCard
                      image={image}
                      aspectClass={
                        square ? "aspect-square w-full max-w-[430px]" : "aspect-[16/10]"
                      }
                      sizes="(max-width: 768px) 100vw, 55vw"
                    />
                  </Reveal>
                  <Reveal
                    delay={120}
                    className={`${reversed ? "md:order-1" : ""} md:col-span-5`}
                  >
                    <span
                      aria-hidden
                      className="font-serif text-[42px] leading-none text-[var(--cf-accent)]/25"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Paragraphs
                      paragraphs={paragraphs}
                      className="mt-4 space-y-4 text-base leading-[1.95] text-[var(--cf-muted)]"
                    />
                  </Reveal>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================== 07 正式告白 ===================== */}
      <section id="confession" className="scroll-mt-2">
        <div className="mx-auto max-w-[1120px] px-6 py-20 md:px-10 md:py-28">
          <Reveal className="text-center">
            <p className={labelClass}>{copy.confession.label}</p>
            <h2 className="mt-4 font-serif text-[clamp(1.7rem,3.8vw,2.5rem)] leading-snug">
              {copy.confession.title}
            </h2>
          </Reveal>

          <div className="mt-12 grid items-center gap-10 md:grid-cols-2 md:gap-14">
            <Reveal>
              <PhotoCard
                image={images.courage}
                aspectClass="aspect-[3/4] w-full max-w-[440px] mx-auto"
                sizes="(max-width: 768px) 100vw, 45vw"
              />
            </Reveal>
            <Reveal delay={120}>
              <p className="font-serif text-[clamp(1.3rem,2.5vw,1.7rem)] leading-[2.05] whitespace-pre-wrap text-[var(--cf-text)]">
                {copy.confession.prelude}
              </p>
            </Reveal>
          </div>

          <Reveal className="mt-14 md:mt-16">
            <PhotoCard
              image={images.confession}
              aspectClass="aspect-[16/11] md:aspect-[16/8]"
              sizes="(max-width: 1120px) 100vw, 1120px"
            />
          </Reveal>

          <Reveal delay={100} className="mx-auto mt-12 max-w-2xl text-center md:mt-14">
            <p className="font-serif text-[clamp(2.1rem,5.4vw,2.9rem)] leading-none tracking-[0.06em] text-[var(--cf-accent-deep)]">
              {copy.confession.highlight}
            </p>
            <Paragraphs
              paragraphs={copy.confession.core.split("\n\n")}
              className="mt-6 space-y-4 text-base leading-[1.95] text-[var(--cf-muted)]"
            />

            <div className="mt-12 rounded-[24px] border border-[#e9d6d8] bg-white/75 p-6 shadow-[0_24px_60px_-45px_rgba(80,50,35,0.55)] md:p-8">
              <h3 className="font-serif text-[clamp(1.45rem,3vw,2rem)] leading-snug text-[var(--cf-text)]">
                {copy.confession.question}
              </h3>
              {response === "pending" ? (
                <div className="mt-7 flex flex-col items-stretch justify-center gap-4 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => chooseResponse("accepted")}
                    className={`${primaryButtonClass} sm:min-w-[164px]`}
                  >
                    {copy.confession.acceptButton}
                  </button>
                  <button
                    type="button"
                    onClick={() => chooseResponse("thinking")}
                    className={`${secondaryButtonClass} sm:min-w-[164px]`}
                  >
                    {copy.confession.thinkButton}
                  </button>
                </div>
              ) : null}
              <p className="mt-4 text-xs leading-5 text-[var(--cf-muted)]">
                {copy.confession.hint}
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ===================== 08 回应与结尾（动态渲染） ===================== */}
      <section id="ending" ref={endingRef} className="scroll-mt-2">
        <div className="mx-auto max-w-[1120px] px-6 pb-6 md:px-10">
          {response === "accepted" ? (
            <div className="space-y-6">
              {/* 告白成功主画面：立即展示，不打断、不弹窗 */}
              <Reveal>
                <div className="relative overflow-hidden rounded-[28px] bg-[#241a16] text-[#f8eee2]">
                  <div className="absolute inset-0">
                    {images.confession.show !== false && images.confession.src ? (
                      <Image
                        src={images.confession.src}
                        alt=""
                        aria-hidden
                        fill
                        unoptimized
                        sizes="(max-width: 1120px) 100vw, 1120px"
                        className="object-cover opacity-25"
                        style={{ objectPosition: images.confession.position ?? "50% 50%" }}
                      />
                    ) : null}
                  </div>
                  <div
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-b from-[#1c1310]/70 via-[#1c1310]/78 to-[#1c1310]/92"
                  />
                  <CelebratingHearts />
                  <CelebratingPetals />
                  <div className="relative z-10 px-6 py-16 text-center md:px-16 md:py-24">
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] tracking-[0.3em] text-[#f3d9c0] backdrop-blur">
                      <Heart className="h-3 w-3" fill="currentColor" aria-hidden />
                      A NEW CHAPTER
                    </span>
                    <h2 className="mx-auto mt-6 max-w-2xl font-serif text-[clamp(1.9rem,5vw,3rem)] leading-snug text-[#fbf1e7]">
                      {accepted.title}
                    </h2>
                    <Paragraphs
                      paragraphs={accepted.paragraphs}
                      className="mx-auto mt-6 max-w-xl space-y-4 text-base leading-[1.95] text-white/80"
                    />
                    <p className="mt-8 font-serif text-2xl tracking-[0.2em] text-[#fbf1e7]">
                      {resolved.people.senderName} &amp; {resolved.people.recipientName}
                    </p>
                  </div>
                </div>
              </Reveal>

              {/* 非强制纪念日邀请：展示在成功画面下方，不弹窗、不强制、不反复提醒 */}
              {anniversaryStage !== "skipped" ? (
                <div className="confession-invite-in mx-auto max-w-3xl">
                  <div className="rounded-[24px] border border-[#eadccb] bg-white/75 p-6 text-center shadow-[0_24px_60px_-45px_rgba(80,50,35,0.55)] md:p-8">
                    {anniversaryStage === "invite" ? (
                      <>
                        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[var(--cf-accent)]/10 text-[var(--cf-accent)]">
                          <CalendarHeart className="h-5 w-5" aria-hidden />
                        </span>
                        <h3 className="mt-4 font-serif text-[clamp(1.35rem,3vw,1.75rem)] leading-snug text-[var(--cf-text)]">
                          {accepted.anniversary.inviteTitle}
                        </h3>
                        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[var(--cf-muted)]">
                          {accepted.anniversary.inviteDescription}
                        </p>
                        <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                          <button
                            type="button"
                            onClick={startAnniversarySetup}
                            className={`${primaryButtonClass} w-full sm:w-auto`}
                          >
                            {accepted.anniversary.setButton}
                          </button>
                          <button
                            type="button"
                            onClick={skipAnniversary}
                            className={`${secondaryButtonClass} w-full sm:w-auto`}
                          >
                            {accepted.anniversary.skipButton}
                          </button>
                        </div>
                      </>
                    ) : null}

                    {anniversaryStage === "picking" ? (
                      <div className="confession-letter-open">
                        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[var(--cf-accent)]/10 text-[var(--cf-accent)]">
                          <CalendarHeart className="h-5 w-5" aria-hidden />
                        </span>
                        <label
                          htmlFor="confession-anniversary-date"
                          className="mt-4 block font-serif text-[clamp(1.3rem,2.8vw,1.65rem)] leading-snug text-[var(--cf-text)]"
                        >
                          {accepted.anniversary.pickerLabel}
                        </label>
                        <div className="mx-auto mt-5 flex max-w-md flex-col gap-3 sm:flex-row">
                          <input
                            id="confession-anniversary-date"
                            type="date"
                            value={anniversaryDate}
                            onChange={(event) => setAnniversaryDate(event.target.value)}
                            className="min-h-12 w-full flex-1 rounded-xl border border-[#dfcfbd] bg-white px-3 text-base text-[var(--cf-text)] [color-scheme:light] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent)]"
                          />
                          <button
                            type="button"
                            onClick={confirmAnniversary}
                            disabled={!anniversaryDate}
                            className={`${primaryButtonClass} w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-45`}
                          >
                            {accepted.anniversary.confirmButton}
                          </button>
                        </div>
                        <div className="mt-4 flex flex-col items-center gap-2">
                          <button
                            type="button"
                            onClick={skipAnniversary}
                            className="inline-flex min-h-11 items-center justify-center rounded-full px-4 text-xs text-[var(--cf-muted)] underline-offset-4 transition hover:text-[var(--cf-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent)]"
                          >
                            {accepted.anniversary.skipButton}
                          </button>
                          <p className="text-[11px] leading-5 text-[var(--cf-muted)]">
                            {accepted.anniversary.note}
                          </p>
                        </div>
                      </div>
                    ) : null}

                    {anniversaryStage === "saved" ? (
                      <div role="status" aria-live="polite" className="confession-letter-open">
                        <p className="font-serif text-2xl tracking-[0.16em] text-[var(--cf-text)]">
                          {resolved.people.senderName} &amp; {resolved.people.recipientName}
                        </p>
                        <p className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[var(--cf-accent)]/25 bg-[var(--cf-accent)]/[0.07] px-4 py-2.5 text-sm text-[var(--cf-text)]">
                          <CalendarHeart
                            className="h-4 w-4 text-[var(--cf-accent)]"
                            aria-hidden
                          />
                          <span>
                            {accepted.anniversary.savedLabel}：
                            {formatAnniversaryDate(anniversaryDate)}
                          </span>
                        </p>
                        <p className="mt-4 font-serif text-base leading-7 text-[var(--cf-muted)]">
                          {accepted.anniversary.blessing}
                        </p>
                        <p className="mt-3 text-[11px] leading-5 text-[var(--cf-muted)]">
                          {accepted.anniversary.note}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* 最终告白成功结尾：跳过纪念日设置或完成设置后都保留 */}
              <Reveal delay={120}>
                <div className="mx-auto max-w-xl px-2 py-4 text-center">
                  <div aria-hidden className="mb-5 flex items-center justify-center gap-3">
                    <span className="h-px w-12 bg-[var(--cf-accent)]/30" />
                    <Heart
                      className="h-3.5 w-3.5 text-[var(--cf-accent)]/75"
                      fill="currentColor"
                    />
                    <span className="h-px w-12 bg-[var(--cf-accent)]/30" />
                  </div>
                  <p className="font-serif text-[clamp(1.15rem,2.6vw,1.45rem)] leading-8 text-[var(--cf-text)]">
                    {accepted.closing}
                  </p>
                </div>
              </Reveal>
            </div>
          ) : null}

          {response === "thinking" ? (
            <Reveal>
              <div className="relative overflow-hidden rounded-[28px] border border-[#eadccb] bg-[#fdf8f2]">
                <div className="absolute inset-0">
                  {images.opening.show !== false && images.opening.src ? (
                    <Image
                      src={images.opening.src}
                      alt=""
                      aria-hidden
                      fill
                      unoptimized
                      sizes="(max-width: 1120px) 100vw, 1120px"
                      className="object-cover opacity-[0.14]"
                      style={{ objectPosition: images.opening.position ?? "50% 50%" }}
                    />
                  ) : null}
                </div>
                <div className="relative z-10 px-6 py-16 text-center md:px-16 md:py-24">
                  <Heart
                    className="mx-auto h-6 w-6 text-[var(--cf-accent)]"
                    aria-hidden
                  />
                  <h2 className="mx-auto mt-5 max-w-2xl font-serif text-[clamp(1.8rem,4.6vw,2.75rem)] leading-snug text-[var(--cf-text)]">
                    {thinking.title}
                  </h2>
                  <Paragraphs
                    paragraphs={thinking.paragraphs}
                    className="mx-auto mt-6 max-w-xl space-y-4 text-base leading-[1.95] text-[var(--cf-muted)]"
                  />
                  <p className="mt-8 font-serif text-xl tracking-[0.2em] text-[var(--cf-text)]">
                    {resolved.people.senderName}
                  </p>
                  <p className="mt-3 text-sm text-[var(--cf-muted)]">{thinking.closing}</p>
                </div>
              </div>
            </Reveal>
          ) : null}
        </div>
      </section>

      {/* ===================== 页脚与回顶 ===================== */}
      <footer className="mx-auto flex max-w-[1120px] flex-col items-center gap-4 px-6 pb-20 pt-10 text-center md:px-10">
        <button
          type="button"
          onClick={() => backToStart(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e3d6c8] bg-white/75 px-5 text-xs tracking-wide text-[var(--cf-text)] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent)]"
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden />
          {copy.footer.backToTop}
        </button>
        <p className="text-[11px] tracking-[0.3em] text-[var(--cf-muted)]">{copy.footer.brand}</p>
      </footer>

      {/* 左下角悬浮回顶：滚动后出现 */}
      {progress > 0.12 ? (
        <button
          type="button"
          onClick={() => backToStart(false)}
          aria-label={copy.footer.backToTop}
          title={copy.footer.backToTop}
          className="fixed bottom-5 left-4 z-40 grid h-11 w-11 place-items-center rounded-full border border-[#e7d8c8] bg-white/85 text-[var(--cf-text)] shadow-[0_10px_30px_-12px_rgba(60,40,30,0.45)] backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent)]"
        >
          <ArrowUp className="h-4 w-4" aria-hidden />
        </button>
      ) : null}

      {/* 右下角音乐按钮：默认暂停，没有配置音乐时不渲染 */}
      {hasMusic ? (
        <button
          type="button"
          onClick={toggleMusic}
          aria-label={
            musicPlaying
              ? `暂停音乐${theme.musicTitle ? `：${theme.musicTitle}` : ""}`
              : `播放音乐${theme.musicTitle ? `：${theme.musicTitle}` : ""}`
          }
          aria-pressed={musicPlaying}
          title={musicPlaying ? "暂停音乐" : "播放音乐"}
          className="fixed right-4 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+5rem))] z-40 grid h-11 w-11 place-items-center rounded-full border border-[#e7d8c8] bg-white/85 text-[var(--cf-text)] shadow-[0_12px_34px_-14px_rgba(60,40,30,0.55)] backdrop-blur transition hover:bg-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cf-accent)]"
        >
          <MusicStyleIcon style={theme.musicStyle ?? "A"} playing={musicPlaying} />
        </button>
      ) : null}

      {musicHint ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#2e2623]/88 px-4 py-2 text-xs text-white shadow-lg backdrop-blur"
        >
          {musicHint}
        </div>
      ) : null}
      </div>
    </ConfessionLightboxProvider>
  );
}