"use client";

import { Music, Pause } from "lucide-react";

/** 常驻音乐控件：右上角，44px 触控目标，aria-pressed 反映真实播放状态 */
export function MusicPlayer({
  playing,
  onToggle,
  preview = false,
}: {
  playing: boolean;
  onToggle: () => void;
  /** 预览模式顶部有提示条，按钮需要下移避让 */
  preview?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={playing}
      aria-label={playing ? "暂停背景音乐" : "播放背景音乐"}
      className={`border-line text-rose-deep fixed right-4 z-40 grid h-11 w-11 place-items-center rounded-full border bg-white/80 shadow-[0_8px_24px_-14px_rgba(34,30,31,0.5)] backdrop-blur ${
        preview
          ? "top-[calc(env(safe-area-inset-top)+3.25rem)]"
          : "top-[max(0.75rem,env(safe-area-inset-top))]"
      }`}
    >
      {playing ? (
        <Pause aria-hidden className="h-4 w-4" />
      ) : (
        <Music aria-hidden className="h-4 w-4" />
      )}
    </button>
  );
}
