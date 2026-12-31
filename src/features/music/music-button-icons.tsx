import { Music2, Pause, Play } from "lucide-react";
import type { BgmIconStyle } from "@/lib/bgm";

/** A 方案：未播放为静音音符，播放中为律动声波 */
function WaveMusicIcon({ playing }: { playing: boolean }) {
  if (!playing) {
    return (
      <span className="relative grid h-5 w-5 place-items-center" aria-hidden>
        <Music2 className="h-[18px] w-[18px]" />
        <span className="absolute left-1/2 top-1/2 h-[1.5px] w-[22px] -translate-x-1/2 -translate-y-1/2 rotate-[-45deg] rounded-full bg-current" />
      </span>
    );
  }
  return (
    <span className="flex h-5 items-end justify-center gap-[3px]" aria-hidden>
      <span
        className="bgm-eq-bar h-3 w-[3px] rounded-full bg-current"
        style={{ animationDelay: "0ms" }}
      />
      <span
        className="bgm-eq-bar h-5 w-[3px] rounded-full bg-current"
        style={{ animationDelay: "-220ms" }}
      />
      <span
        className="bgm-eq-bar h-4 w-[3px] rounded-full bg-current"
        style={{ animationDelay: "-440ms" }}
      />
    </span>
  );
}

/** B 方案：未播放为唱片+播放角标，播放中为缓慢旋转的黑胶+暂停角标 */
function VinylMusicIcon({ playing }: { playing: boolean }) {
  return (
    <span className="relative grid h-6 w-6 place-items-center" aria-hidden>
      <span
        className={`relative block h-6 w-6 rounded-full bg-[radial-gradient(circle_at_35%_28%,#7a5748_0%,#3e2c26_42%,#211715_100%)] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08),0_2px_6px_-2px_rgba(0,0,0,0.45)] ring-1 ring-[#c9a875]/70 ${
          playing ? "animate-spin" : ""
        }`}
        style={playing ? { animationDuration: "4s" } : undefined}
      >
        <span className="absolute inset-[3px] rounded-full border border-white/10" />
        <span className="absolute inset-[6px] rounded-full border border-white/10" />
        <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#d9ad7b]" />
        <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#3a2822]" />
      </span>

      {playing ? (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-3 w-3 place-items-center rounded-full bg-[#2a1f1b]/90 text-[#f6e7d4] shadow">
            <Pause className="h-1.5 w-1.5" fill="currentColor" />
          </span>
        </span>
      ) : (
        <span className="absolute -right-1 -bottom-1 grid h-3 w-3 place-items-center rounded-full bg-[#9c6157] text-white shadow">
          <Play className="h-1.5 w-1.5 translate-x-[0.5px]" fill="currentColor" />
        </span>
      )}
    </span>
  );
}

/** C 方案：极简音符，未播放半透明，播放中变色并带呼吸光环 */
function SimpleNoteMusicIcon({ playing }: { playing: boolean }) {
  if (!playing) {
    return (
      <span className="grid h-5 w-5 place-items-center" aria-hidden>
        <Music2 className="h-5 w-5 opacity-45" />
      </span>
    );
  }
  return (
    <span className="relative grid h-5 w-5 place-items-center text-[#c06a52]" aria-hidden>
      <span className="music-halo pointer-events-none absolute -inset-1.5 rounded-full border border-current" />
      <span
        className="music-halo pointer-events-none absolute -inset-1.5 rounded-full border border-current"
        style={{ animationDelay: "0.9s" }}
      />
      <Music2 className="relative h-5 w-5" />
    </span>
  );
}

/** 按资料收集页选择的方案渲染背景音乐按钮图标 */
export function MusicStyleIcon({
  style = "A",
  playing,
}: {
  style?: BgmIconStyle;
  playing: boolean;
}) {
  if (style === "B") return <VinylMusicIcon playing={playing} />;
  if (style === "C") return <SimpleNoteMusicIcon playing={playing} />;
  return <WaveMusicIcon playing={playing} />;
}

/** @deprecated 兼容旧调用，等价于 A 方案 */
export function ProposalMusicIcon({ playing }: { playing: boolean }) {
  return <WaveMusicIcon playing={playing} />;
}

/** @deprecated 兼容旧调用，等价于 C 方案 */
export function AnniversaryMusicIcon({ playing }: { playing: boolean }) {
  return <SimpleNoteMusicIcon playing={playing} />;
}
