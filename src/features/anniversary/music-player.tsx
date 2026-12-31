"use client";

import { useRef, useState } from "react";
import { MusicStyleIcon } from "@/features/music/music-button-icons";
import type { AnniversaryConfig } from "./anniversary-config";

/** 背景音乐：只在配置了音乐时显示，由用户主动点击播放/暂停，加载失败时隐藏 */
export function MusicPlayer({ music }: { music: AnniversaryConfig["music"] }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!music.enabled || !music.src.trim() || failed) return null;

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
        src={music.src}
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
        className="fixed right-4 bottom-[5.6rem] z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#e0cdb8] bg-[#fffaf2]/92 text-[#8f5a4d] shadow-[0_10px_26px_-14px_rgba(80,50,35,0.55)] backdrop-blur transition-colors hover:bg-[#fffaf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c6157]"
      >
        <MusicStyleIcon style={music.style ?? "C"} playing={playing} />
      </button>
    </>
  );
}
