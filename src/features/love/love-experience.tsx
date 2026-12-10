"use client";

import { useRef, useState } from "react";
import { Heart } from "lucide-react";
import type { LoveConfig } from "@/lib/validators/page-config.schema";
import { LoveCover } from "./love-cover";
import { LoveLetter } from "./love-letter";
import { LoveTimeline } from "./love-timeline";
import { MusicPlayer } from "./music-player";
import { PhotoGallery, type LovePhoto } from "./photo-gallery";

export type LoveExperienceProps = {
  config: LoveConfig;
  coverUrl: string | null;
  musicUrl: string | null;
  days: number;
  photos: LovePhoto[];
  /** 预览模式：顶部有提示条，正文需要多留一点空间 */
  preview?: boolean;
};

/**
 * 客户展示页交互壳。
 * 只做三件需要浏览器的事：封面开合、音乐播放状态、失败提示；
 * 内容全部由服务端渲染后传入，保证首屏可见且可被搜索引擎/无 JS 环境读取。
 */
export function LoveExperience({
  config,
  coverUrl,
  musicUrl,
  days,
  photos,
  preview = false,
}: LoveExperienceProps) {
  const [opened, setOpened] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [musicError, setMusicError] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const contentRef = useRef<HTMLElement>(null);

  function playMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.play().then(
      () => {
        setPlaying(true);
        setMusicError(false);
      },
      () => {
        setPlaying(false);
        setMusicError(true);
      },
    );
  }

  function handleStart() {
    setOpened(true);
    if (musicUrl) playMusic();
    // 把焦点交给正文，键盘/读屏用户不用重新从头找内容
    requestAnimationFrame(() => contentRef.current?.focus({ preventScroll: true }));
  }

  function handleToggleMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    playMusic();
  }

  return (
    <div className="bg-paper relative min-h-dvh w-full overflow-x-hidden">
      {musicUrl ? (
        <audio
          ref={audioRef}
          src={musicUrl}
          loop
          preload="none"
          onPause={() => setPlaying(false)}
          onPlay={() => setPlaying(true)}
          onError={() => {
            setPlaying(false);
            setMusicError(true);
          }}
        />
      ) : null}

      {opened && musicUrl ? (
        <MusicPlayer playing={playing} onToggle={handleToggleMusic} preview={preview} />
      ) : null}

      {!opened ? (
        <LoveCover
          config={config}
          coverUrl={coverUrl}
          hasMusic={Boolean(musicUrl)}
          days={days}
          onStart={handleStart}
        />
      ) : (
        <main
          ref={contentRef}
          tabIndex={-1}
          className={`mx-auto w-full max-w-[30rem] px-5 pb-20 outline-none ${
            preview ? "pt-20" : "pt-12"
          }`}
        >
          <header className="text-center">
            <span className="text-muted text-[11px] tracking-[0.4em]">SHIYU · 时屿</span>
            <h1 className="text-ink mt-3 font-serif text-2xl">
              {config.partnerA}
              <span className="text-rose mx-1.5 align-middle text-base">&amp;</span>
              {config.partnerB}
            </h1>
            {days > 0 ? (
              <p className="text-muted mt-2 text-xs">
                在一起的
                <span className="text-rose-deep mx-1 font-serif text-base tabular-nums">
                  {days}
                </span>
                天
              </p>
            ) : null}
          </header>

          <PhotoGallery photos={photos} />
          <LoveTimeline items={config.timeline} />
          <LoveLetter letter={config.letter} />

          {config.ending.trim() ? (
            <section aria-label="结尾祝福" className="mt-14 text-center">
              <Heart aria-hidden className="text-rose/50 mx-auto h-4 w-4" />
              <p className="text-ink-soft mt-3 font-serif text-sm leading-7 break-words whitespace-pre-wrap">
                {config.ending}
              </p>
            </section>
          ) : null}

          <footer className="text-muted mt-16 text-center text-[11px] leading-6">
            <p className="tracking-[0.3em]">时屿 · 为你们保存这一刻</p>
          </footer>

          <button
            type="button"
            onClick={() => {
              setOpened(false);
              audioRef.current?.pause();
              window.scrollTo({ top: 0, behavior: "auto" });
            }}
            className="text-muted mx-auto mt-8 block text-[11px] underline underline-offset-4"
          >
            回到封面
          </button>
        </main>
      )}

      {musicError ? (
        <p
          role="status"
          className="border-line text-muted fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 rounded-full border bg-white/90 px-4 py-2 text-[11px] shadow-sm backdrop-blur"
        >
          音乐暂时无法播放，可稍后重试
        </p>
      ) : null}
    </div>
  );
}
