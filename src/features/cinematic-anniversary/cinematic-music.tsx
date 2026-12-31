"use client";

import { useRef, useState } from "react";
import { MusicStyleIcon } from "@/features/music/music-button-icons";
import type { CinematicAnniversaryConfig } from "./cinematic-config";

/** 背景音乐：未配置或加载失败时隐藏，由用户主动点击播放/暂停，绝不自动播放 */
export function CinematicMusicPlayer({ music }: { music: CinematicAnniversaryConfig["music"] }) {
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
        className="cinematic-music-button fixed right-4 bottom-[5.6rem] z-40 flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A875]"
      >
        <MusicStyleIcon style={music.style ?? "C"} playing={playing} />
      </button>
    </>
  );
}
