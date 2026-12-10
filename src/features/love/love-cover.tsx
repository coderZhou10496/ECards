import Image from "next/image";
import { Heart } from "lucide-react";
import type { LoveConfig } from "@/lib/validators/page-config.schema";
import { formatChineseDate } from "@/lib/love-days";

export type LoveCoverProps = {
  config: LoveConfig;
  coverUrl: string | null;
  hasMusic: boolean;
  /** 在一起的天数，0 表示起始日在未来 */
  days: number;
  onStart: () => void;
};

/** 开场封面：整屏、可读性优先，首次点击由按钮触发（同时作为音乐播放的用户手势） */
export function LoveCover({ config, coverUrl, hasMusic, days, onStart }: LoveCoverProps) {
  const onImage = Boolean(coverUrl);

  return (
    <section
      aria-labelledby="love-cover-title"
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden px-6 py-16"
    >
      {coverUrl ? (
        <Image
          src={coverUrl}
          alt=""
          aria-hidden
          fill
          priority
          unoptimized
          sizes="100vw"
          className="object-cover"
        />
      ) : null}

      <div
        aria-hidden
        className={
          onImage
            ? "absolute inset-0 bg-gradient-to-b from-black/35 via-black/35 to-black/75"
            : "from-paper via-paper-deep to-rose-soft absolute inset-0 bg-gradient-to-b"
        }
      />

      {/* 装饰：低饱和爱的碎片，reduced-motion 下静止 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <Heart className="animate-heart-float text-rose/25 absolute top-[18%] left-[12%] h-4 w-4" />
        <Heart className="animate-heart-float-slow text-rose/20 absolute top-[62%] right-[14%] h-3 w-3" />
        <Heart className="animate-heart-float text-gold/30 absolute top-[34%] right-[22%] h-2.5 w-2.5" />
        <Heart className="animate-heart-float-slow text-rose/20 absolute bottom-[22%] left-[20%] h-3.5 w-3.5" />
      </div>

      <div className="relative z-10 flex w-full max-w-[26rem] flex-col items-center text-center">
        <span
          className={`text-[11px] tracking-[0.45em] ${onImage ? "text-white/70" : "text-muted"}`}
        >
          SHIYU · 时屿
        </span>

        <h1
          id="love-cover-title"
          className={`mt-8 font-serif text-[2rem] leading-tight sm:text-4xl ${
            onImage ? "text-white" : "text-ink"
          }`}
        >
          {config.partnerA}
          <span className={`mx-2 align-middle text-xl ${onImage ? "text-white/70" : "text-rose"}`}>
            &amp;
          </span>
          {config.partnerB}
        </h1>

        {days > 0 ? (
          <>
            <p
              className={`mt-8 text-[11px] tracking-[0.3em] ${
                onImage ? "text-white/70" : "text-muted"
              }`}
            >
              我们在一起
            </p>
            <p
              className={`mt-2 font-serif text-6xl tabular-nums ${
                onImage ? "text-white" : "text-rose-deep"
              }`}
            >
              {days}
            </p>
            <p className={`mt-1 text-xs ${onImage ? "text-white/70" : "text-muted"}`}>天</p>
          </>
        ) : (
          <p className={`mt-8 text-sm ${onImage ? "text-white/80" : "text-ink-soft"}`}>
            故事从 {formatChineseDate(config.startDate)} 开始
          </p>
        )}

        <p className={`mt-6 text-xs ${onImage ? "text-white/60" : "text-muted"}`}>
          {formatChineseDate(config.startDate)} 起
        </p>

        <button
          type="button"
          onClick={onStart}
          className={`mt-12 inline-flex min-h-12 items-center gap-2 rounded-full px-8 text-sm font-medium transition active:scale-[0.98] ${
            onImage
              ? "border border-white/40 bg-white/15 text-white backdrop-blur"
              : "bg-rose text-white shadow-[0_14px_30px_-14px_rgba(185,106,116,0.8)]"
          }`}
        >
          <Heart aria-hidden className="h-4 w-4" />
          开启专属回忆
        </button>

        {hasMusic ? (
          <p className={`mt-4 text-[11px] ${onImage ? "text-white/50" : "text-muted"}`}>
            点击后为你播放背景音乐
          </p>
        ) : null}
      </div>
    </section>
  );
}
