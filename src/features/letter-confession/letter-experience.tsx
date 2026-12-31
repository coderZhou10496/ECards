"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { LetterConfessionConfig } from "./letter-config";
import { LetterConfessionSection, type LetterResponse } from "./letter-confession";
import { LetterEnvelopeHero, type EnvelopeStage } from "./letter-envelope-hero";
import { LetterFeelingsSection } from "./letter-feelings";
import { LetterFooter } from "./letter-footer";
import { LetterLightboxProvider, type LetterLightboxItem } from "./letter-lightbox";
import { LetterMainLoveLetterSection, type LetterPaperStage } from "./letter-main-letter";
import { LetterMomentsSection } from "./letter-moments";
import { LetterMusicButton, LetterMusicHint } from "./letter-music";
import { LetterOpeningSection } from "./letter-opening";
import { LetterPreparationSection } from "./letter-preparation";
import { LETTER_CHAPTERS, LetterReadingProgress } from "./letter-progress";
import { LetterResponseSection } from "./letter-response";
import { resolveLetterCopy, resolvePeopleNames } from "./letter-utils";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function buildLightboxItems(config: LetterConfessionConfig): LetterLightboxItem[] {
  const { images } = config;
  const ordered = [
    images.opening,
    images.meeting,
    ...(images.meetingExtra ? [images.meetingExtra] : []),
    images.park,
    images.seaside,
    images.starry,
    ...(images.momentExtras ?? []),
    images.rose,
    images.writing,
    images.preparation,
    images.bouquet,
    images.garden,
    images.courage,
    images.confession,
  ];
  const seen = new Set<string>();
  const items: LetterLightboxItem[] = [];
  for (const image of ordered) {
    if (!image?.src || image.show === false || seen.has(image.src)) continue;
    seen.add(image.src);
    items.push(image);
  }
  return items;
}

const ENVELOPE_ANIMATION_MS = 900;
const LETTER_UNFOLD_MS = 700;
const MUSIC_HINT_TEXT = "点击左上角音乐按钮即可播放";

/** 恋爱表白模板二 · 一封写给你的信：8 个模块、信封/信纸/便签与双分支回应 */
export function LetterConfessionExperience({
  config,
  showcaseBadge,
}: {
  config: LetterConfessionConfig;
  /** 模板示例页顶部的轻提示文案；正式客户页不传 */
  showcaseBadge?: string;
}) {
  const copy = useMemo(() => resolveLetterCopy(config), [config]);
  const people = useMemo(() => resolvePeopleNames(config.people), [config.people]);
  const lightboxItems = useMemo(() => buildLightboxItems(config), [config]);
  const { theme, images, options } = config;

  const [envelopeStage, setEnvelopeStage] = useState<EnvelopeStage>("closed");
  const [letterStage, setLetterStage] = useState<LetterPaperStage>("collapsed");
  const [response, setResponse] = useState<LetterResponse>("pending");
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicFailed, setMusicFailed] = useState(false);
  const [musicHint, setMusicHint] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const audioRef = useRef<HTMLAudioElement>(null);
  const envelopeTimerRef = useRef<number | null>(null);
  const letterTimerRef = useRef<number | null>(null);

  const musicUrl = (options.musicUrl ?? "").trim();
  const hasMusic = Boolean(options.showMusic && musicUrl && !musicFailed);

  const rootStyle = {
    "--letter-paper": theme.paper,
    "--letter-paper-deep": theme.paperDeep,
    "--letter-ink": theme.ink,
    "--letter-accent": theme.accent,
    "--letter-muted": theme.muted,
    "--letter-sage": theme.sage,
    "--letter-blush": theme.blush,
  } as CSSProperties;

  const scrollBehavior = useCallback((): ScrollBehavior => {
    return prefersReducedMotion() ? "auto" : "smooth";
  }, []);

  const scrollToId = useCallback(
    (id: string) => {
      document.getElementById(id)?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    },
    [scrollBehavior],
  );

  // 顶部进度条与当前页码
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
      let current = 0;
      const line = window.innerHeight * 0.45;
      for (let i = 0; i < LETTER_CHAPTERS.length; i += 1) {
        const chapter = LETTER_CHAPTERS[i];
        if (!chapter) continue;
        const el = document.getElementById(chapter.id);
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

  // 清理计时器
  useEffect(() => {
    return () => {
      if (envelopeTimerRef.current !== null) window.clearTimeout(envelopeTimerRef.current);
      if (letterTimerRef.current !== null) window.clearTimeout(letterTimerRef.current);
    };
  }, []);

  // 音乐轻提示自动消失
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
            setMusicHint(MUSIC_HINT_TEXT);
          });
      } else {
        setMusicPlaying(true);
      }
    } catch {
      setMusicPlaying(false);
      setMusicHint(MUSIC_HINT_TEXT);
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

  const finishEnvelopeOpen = useCallback(() => {
    if (envelopeTimerRef.current !== null) {
      window.clearTimeout(envelopeTimerRef.current);
      envelopeTimerRef.current = null;
    }
    setEnvelopeStage("opened");
    window.requestAnimationFrame(() => scrollToId("opening"));
  }, [scrollToId]);

  const openEnvelope = useCallback(() => {
    if (envelopeStage === "opening") return;
    if (envelopeStage === "opened") {
      scrollToId("opening");
      return;
    }
    if (!options.enableEnvelopeAnimation || prefersReducedMotion()) {
      finishEnvelopeOpen();
      return;
    }
    setEnvelopeStage("opening");
    envelopeTimerRef.current = window.setTimeout(() => {
      envelopeTimerRef.current = null;
      setEnvelopeStage("opened");
      window.requestAnimationFrame(() => scrollToId("opening"));
    }, ENVELOPE_ANIMATION_MS);
  }, [envelopeStage, finishEnvelopeOpen, options.enableEnvelopeAnimation, scrollToId]);

  const expandLetter = useCallback(() => {
    if (letterStage !== "collapsed") return;
    if (!options.enablePaperAnimation || prefersReducedMotion()) {
      setLetterStage("expanded");
      return;
    }
    setLetterStage("opening");
    letterTimerRef.current = window.setTimeout(() => {
      letterTimerRef.current = null;
      setLetterStage("expanded");
    }, LETTER_UNFOLD_MS);
  }, [letterStage, options.enablePaperAnimation]);

  const skipLetterAnimation = useCallback(() => {
    if (letterTimerRef.current !== null) {
      window.clearTimeout(letterTimerRef.current);
      letterTimerRef.current = null;
    }
    setLetterStage("expanded");
  }, []);

  const closeLetter = useCallback(() => {
    if (letterTimerRef.current !== null) {
      window.clearTimeout(letterTimerRef.current);
      letterTimerRef.current = null;
    }
    setLetterStage("collapsed");
    window.setTimeout(() => scrollToId("main-letter"), 60);
  }, [scrollToId]);

  const respond = useCallback(
    (next: "accepted" | "thinking") => {
      setResponse(next);
      window.setTimeout(() => {
        window.requestAnimationFrame(() => scrollToId("response"));
      }, 80);
    },
    [scrollToId],
  );

  const replay = useCallback(() => {
    if (envelopeTimerRef.current !== null) {
      window.clearTimeout(envelopeTimerRef.current);
      envelopeTimerRef.current = null;
    }
    if (letterTimerRef.current !== null) {
      window.clearTimeout(letterTimerRef.current);
      letterTimerRef.current = null;
    }
    setEnvelopeStage("closed");
    setLetterStage("collapsed");
    setResponse("pending");
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    });
  }, [scrollBehavior]);

  return (
    <LetterLightboxProvider items={lightboxItems}>
      <div
        style={rootStyle}
        className="letter-root relative min-h-dvh w-full overflow-x-hidden bg-[var(--letter-paper)] font-sans text-[var(--letter-ink)] antialiased"
      >
        {options.showMusic && musicUrl ? (
          <audio
            ref={audioRef}
            src={musicUrl}
            loop
            preload="none"
            onPlay={() => setMusicPlaying(true)}
            onPause={() => setMusicPlaying(false)}
            onError={() => {
              setMusicPlaying(false);
              setMusicFailed(true);
            }}
          />
        ) : null}

        <LetterReadingProgress
          show={options.showReadingProgress}
          progress={progress}
          activeIndex={activeIndex}
        />
        {hasMusic ? (
          <LetterMusicButton
            playing={musicPlaying}
            title={options.musicTitle}
            style={options.musicStyle ?? "A"}
            onToggle={toggleMusic}
          />
        ) : null}
        <LetterMusicHint hint={musicHint} />

        <main>
          {/* 01 收到一封信 */}
          <LetterEnvelopeHero
            copy={copy.hero}
            openingImage={images.opening}
            stage={envelopeStage}
            onOpen={openEnvelope}
            onSkip={finishEnvelopeOpen}
            onContinue={() => scrollToId("opening")}
            showcaseBadge={showcaseBadge}
          />

          {/* 02 写给你的开场 */}
          <LetterOpeningSection
            copy={copy.opening}
            image={images.meeting}
            extraImage={images.meetingExtra}
          />

          {/* 03 那些让我心动的瞬间 */}
          <LetterMomentsSection
            copy={copy.moments}
            images={{ park: images.park, seaside: images.seaside, starry: images.starry }}
            extraImages={images.momentExtras}
          />

          {/* 04 有句话想告诉你 */}
          <LetterFeelingsSection copy={copy.feelings} image={images.rose} />

          {/* 05 认真写下这些话 */}
          <LetterMainLoveLetterSection
            copy={copy.letter}
            image={images.writing}
            senderName={people.senderName}
            recipientName={people.recipientName}
            stage={letterStage}
            onExpand={expandLetter}
            onSkipAnimation={skipLetterAnimation}
            onClose={closeLetter}
          />

          {/* 06 为今天做的准备 */}
          <LetterPreparationSection
            copy={copy.preparation}
            images={{
              preparation: images.preparation,
              bouquet: images.bouquet,
              garden: images.garden,
            }}
          />

          {/* 07 最后一页，想亲口告诉你 */}
          <LetterConfessionSection
            copy={copy.confession}
            images={{ courage: images.courage, confession: images.confession }}
            response={response}
            onRespond={respond}
          />

          {/* 08 等待你的回信：只显示女生选择的那一种结尾 */}
          {response !== "pending" ? (
            <LetterResponseSection
              copy={copy.ending}
              people={people}
              response={response}
            />
          ) : null}
        </main>

        <LetterFooter copy={copy.footer} onBackToTop={replay} />
      </div>
    </LetterLightboxProvider>
  );
}
