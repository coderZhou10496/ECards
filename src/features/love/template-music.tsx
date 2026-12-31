"use client";

import { useRef, useState } from "react";
import { Music, Pause } from "lucide-react";

/**
 * 画册 / 胶片模板的背景音乐按钮：不自动播放，由用户点击触发。
 * 无音乐配置时不渲染。
 */
export function TemplateMusic({
  src,
  tone = "light",
  preview = false,
}: {
  src: string;
  tone?: "light" | "dark";
  preview?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) return null;

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    audio.play().then(
      () => {
        setPlaying(true);
        setFailed(false);
      },
      () => {
        setPlaying(false);
        setFailed(true);
      },
    );
  }

  return (
    <>
      <audio
        ref={audioRef}
        src={src}
        loop
        preload="none"
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "暂停背景音乐" : "播放背景音乐"}
        className={`fixed right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border shadow-sm backdrop-blur transition-colors ${
          preview ? "bottom-[3.75rem]" : "bottom-5"
        } ${
          tone === "dark"
            ? "border-white/20 bg-black/55 text-[#f1e8d8]"
            : "border-[#e2d5c3] bg-[#fffaf2]/90 text-[#7a3b33]"
        }`}
      >
        {playing ? (
          <Pause aria-hidden className="h-4 w-4" />
        ) : (
          <Music aria-hidden className="h-4 w-4" />
        )}
      </button>
    </>
  );
}