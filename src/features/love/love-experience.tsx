"use client";

import { useRef, useState } from "react";
import { Check, Heart } from "lucide-react";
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

          {/* 恋爱数字：一眼看到这段故事的「厚度」 */}
          <dl className="border-line mt-8 grid grid-cols-4 gap-2 border-y py-4 text-center">
            <div>
              <dt className="text-muted text-[10px] tracking-wider">在一起</dt>
              <dd className="text-rose-deep mt-1 font-serif text-lg tabular-nums">
                {days > 0 ? days : "—"}
                <span className="ml-0.5 text-[10px] font-sans">天</span>
              </dd>
            </div>
            <div>
              <dt className="text-muted text-[10px] tracking-wider">珍藏照片</dt>
              <dd className="text-rose-deep mt-1 font-serif text-lg tabular-nums">
                {photos.length}
                <span className="ml-0.5 text-[10px] font-sans">张</span>
              </dd>
            </div>
            <div>
              <dt className="text-muted text-[10px] tracking-wider">重要时刻</dt>
              <dd className="text-rose-deep mt-1 font-serif text-lg tabular-nums">
                {config.timeline.length}
                <span className="ml-0.5 text-[10px] font-sans">个</span>
              </dd>
            </div>
            <div>
              <dt className="text-muted text-[10px] tracking-wider">已实现心愿</dt>
              <dd className="text-rose-deep mt-1 font-serif text-lg tabular-nums">
                {config.wishes.filter((wish) => wish.done).length}
                <span className="text-muted/70 text-[10px] font-sans">
                  /{config.wishes.length}
                </span>
              </dd>
            </div>
          </dl>

          <PhotoGallery photos={photos} />

          {config.heartbeats.length > 0 ? (
            <section aria-label="心动瞬间" className="mt-14">
              <div className="mb-5 flex items-end justify-between">
                <h2 className="text-ink font-serif text-lg">心动瞬间</h2>
                <span className="text-muted text-[10px] tracking-[0.3em]">HEARTBEATS</span>
              </div>
              <ul className="space-y-2.5">
                {config.heartbeats.map((beat, index) => (
                  <li
                    key={beat.id}
                    className="border-rose-soft bg-rose-soft/25 flex gap-3 rounded-2xl border px-4 py-3.5"
                  >
                    <Heart
                      aria-hidden
                      className="text-rose/55 mt-1 h-3.5 w-3.5 shrink-0"
                      fill="currentColor"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`font-serif leading-7 break-words ${
                          index === 0 ? "text-ink text-[15px]" : "text-ink-soft text-[13px]"
                        }`}
                      >
                        {beat.text}
                      </p>
                    </div>
                    <span className="text-rose/45 shrink-0 pt-1 font-serif text-[10px] tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <LoveTimeline items={config.timeline} />

          {config.facts.length > 0 ? (
            <section aria-label="关于我们" className="mt-14">
              <div className="mb-5 flex items-end justify-between">
                <h2 className="text-ink font-serif text-lg">关于我们</h2>
                <span className="text-muted text-[10px] tracking-[0.3em]">LOVE FILE</span>
              </div>
              <dl className="grid gap-2.5">
                {config.facts.map((fact, index) => (
                  <div
                    key={fact.id}
                    className="border-line flex gap-3 rounded-2xl border bg-white/70 px-4 py-3.5"
                  >
                    <span className="text-rose/60 w-6 shrink-0 pt-0.5 font-serif text-xs tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <dt className="text-rose-deep text-[11px] tracking-wider">{fact.label}</dt>
                      <dd className="text-ink-soft mt-1 text-[13px] leading-6 break-words">
                        {fact.value}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {config.wishes.length > 0 ? (
            <section aria-label="一起完成的事" className="mt-14">
              <div className="mb-4 flex items-end justify-between">
                <h2 className="text-ink font-serif text-lg">一起完成的事</h2>
                <span className="text-muted text-xs tabular-nums">
                  {config.wishes.filter((wish) => wish.done).length} / {config.wishes.length} 已实现
                </span>
              </div>
              <div className="bg-line h-1 w-full overflow-hidden rounded-full">
                <div
                  className="bg-rose h-full rounded-full"
                  style={{
                    width: `${Math.round(
                      (config.wishes.filter((wish) => wish.done).length / config.wishes.length) *
                        100,
                    )}%`,
                  }}
                />
              </div>
              <ol className="mt-4 space-y-2.5">
                {config.wishes.map((wish) => (
                  <li
                    key={wish.id}
                    className="border-line flex items-start gap-3 rounded-xl border px-3.5 py-3"
                  >
                    <span
                      aria-hidden
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                        wish.done
                          ? "border-rose bg-rose text-white"
                          : "border-line text-transparent"
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </span>
                    <span
                      className={`text-[13px] leading-6 break-words ${
                        wish.done ? "text-muted line-through decoration-rose/40" : "text-ink-soft"
                      }`}
                    >
                      {wish.text}
                    </span>
                    {wish.done ? (
                      <span className="text-rose-deep ml-auto shrink-0 text-[10px] tracking-wider">
                        已实现
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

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
