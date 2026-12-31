"use client";

import { MusicStyleIcon } from "@/features/music/music-button-icons";
import type { BgmIconStyle } from "@/lib/bgm";

/** 背景音乐按钮：默认暂停，只有用户点击或拆信手势才尝试播放；未配置/加载失败不渲染 */
export function LetterMusicButton({
  playing,
  title,
  style = "A",
  onToggle,
}: {
  playing: boolean;
  title?: string;
  style?: BgmIconStyle;
  onToggle: () => void;
}) {
  const label = `${playing ? "暂停" : "播放"}背景音乐${title ? `：${title}` : ""}`;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={playing}
      title={label}
      className="fixed right-4 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+5rem))] z-40 grid h-11 w-11 place-items-center rounded-full border border-[#d8c7b3] bg-[#fffdf8]/95 text-[var(--letter-ink,#51463D)] shadow-[0_10px_26px_-12px_rgba(81,70,61,0.6)] backdrop-blur transition-colors hover:bg-[#fffdf8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--letter-accent,#9B625D)]"
    >
      <MusicStyleIcon style={style} playing={playing} />
    </button>
  );
}

/** 音乐播放被拦截时的轻提示，自动消失，不阻断阅读 */
export function LetterMusicHint({ hint }: { hint: string | null }) {
  if (!hint) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[max(3.8rem,calc(env(safe-area-inset-top)+3.2rem))] left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#51463D]/90 px-4 py-2 text-xs text-[#fffdf8] shadow-lg"
    >
      {hint}
    </div>
  );
}
