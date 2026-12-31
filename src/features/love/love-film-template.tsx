import Image from "next/image";
import { Check } from "lucide-react";
import { formatChineseDate } from "@/lib/love-days";
import { TemplateMusic } from "./template-music";
import type { LoveTemplateProps } from "./template-types";

/**
 * 恋爱纪念日 · 胶片电影（love-v3）
 * 黑金胶片质感，把两个人的回忆排成一部短片：
 * 海报封面 → 恋爱数字 → SCENE 主分镜 + 分镜表 → 胶卷回放 → 心动台词 → 上映时间线 → 人物小传 → 待拍清单 → 独白（最后一章） → 片尾字幕。
 * 纯服务端渲染，无客户端状态；有背景音乐时只多一个播放按钮。
 */
export function LoveFilmTemplate({
  config,
  coverUrl,
  musicUrl,
  days,
  photos,
  preview = false,
}: LoveTemplateProps) {
  const { partnerA, partnerB, startDate, letter, ending, timeline, facts, wishes, heartbeats } =
    config;
  const doneWishes = wishes.filter((wish) => wish.done).length;

  // 前 6 张做整幅 SCENE 主分镜，其余做双列分镜表（contact sheet），24 张全部用上
  const featuredScenes = photos.slice(0, 6);
  const contactSheet = photos.slice(6);
  const stripPhotos = photos;

  return (
    <div
      className={`relative min-h-dvh overflow-x-hidden bg-[#0b0a09] text-[#f0e7d8] ${
        preview ? "pt-9" : ""
      }`}
    >
      {musicUrl ? <TemplateMusic src={musicUrl} tone="dark" preview={preview} /> : null}

      {/* 海报封面 */}
      <section className="relative flex min-h-[94dvh] flex-col items-center justify-center overflow-hidden px-6 py-20">
        {coverUrl ? (
          <Image
            src={coverUrl}
            alt=""
            aria-hidden
            fill
            priority
            unoptimized
            sizes="100vw"
            className="object-cover opacity-60"
          />
        ) : null}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(11,10,9,0.15)_0%,rgba(11,10,9,0.72)_62%,#0b0a09_100%)]"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/70 to-transparent"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0b0a09] to-transparent"
        />

        <div className="relative z-10 flex w-full max-w-3xl flex-col items-center text-center">
          <p className="text-[10px] tracking-[0.55em] text-[#c9a063]/85">SHIYU PICTURES PRESENTS</p>

          <p className="mt-10 text-[10px] tracking-[0.5em] text-white/55">A LOVE STORY IN FILM</p>
          <h1 className="mt-4 font-serif text-[2.5rem] leading-tight tracking-wide text-[#f6efe2] sm:text-6xl">
            {partnerA}
            <span className="mx-3 align-middle text-xl text-[#c9a063] sm:text-3xl">&amp;</span>
            {partnerB}
          </h1>

          <div aria-hidden className="mt-8 flex items-center gap-3">
            <span className="h-px w-10 bg-[#c9a063]/60" />
            <span className="text-[10px] tracking-[0.35em] text-[#c9a063]">OUR FILM</span>
            <span className="h-px w-10 bg-[#c9a063]/60" />
          </div>

          <p className="mt-5 text-xs tracking-[0.25em] text-white/70">
            {formatChineseDate(startDate)} 起 · 上映
          </p>
          {days > 0 ? (
            <p className="mt-2 text-[11px] tracking-[0.2em] text-white/50">
              已上映第 <span className="text-base text-[#c9a063] tabular-nums">{days}</span> 天
            </p>
          ) : null}
        </div>

        <div className="absolute bottom-8 left-1/2 z-10 -translate-x-1/2 text-center">
          <p className="text-[10px] tracking-[0.35em] text-white/45">SCROLL · 向下观看</p>
          <span aria-hidden className="mt-2 block text-[#c9a063]/70">
            ↓
          </span>
        </div>
      </section>

      <main className="mx-auto w-full max-w-3xl px-5 pb-24 sm:px-8">
        {/* 开场白 + 恋爱数字 */}
        <section aria-label="开场白" className="border-b border-white/10 py-12 text-center">
          <p className="font-serif text-[15px] leading-8 text-white/75 sm:text-base">
            一部没有剧本的电影，
            <br className="sm:hidden" />
            主演是我们，片长是一辈子。
          </p>

          <dl className="mx-auto mt-8 grid max-w-xl grid-cols-4 gap-2">
            <div>
              <dt className="text-[10px] tracking-[0.15em] text-white/40">片长</dt>
              <dd className="mt-1.5 font-serif text-xl text-[#c9a063] tabular-nums">
                {days > 0 ? days : "—"}
                <span className="ml-0.5 font-sans text-[10px] text-white/50">天</span>
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.15em] text-white/40">剧照</dt>
              <dd className="mt-1.5 font-serif text-xl text-[#c9a063] tabular-nums">
                {photos.length}
                <span className="ml-0.5 font-sans text-[10px] text-white/50">张</span>
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.15em] text-white/40">重要场次</dt>
              <dd className="mt-1.5 font-serif text-xl text-[#c9a063] tabular-nums">
                {timeline.length}
                <span className="ml-0.5 font-sans text-[10px] text-white/50">场</span>
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.15em] text-white/40">已杀青</dt>
              <dd className="mt-1.5 font-serif text-xl text-[#c9a063] tabular-nums">
                {doneWishes}
                <span className="font-sans text-[10px] text-white/50">/{wishes.length}</span>
              </dd>
            </div>
          </dl>
        </section>

        {/* SCENE 主分镜 */}
        {featuredScenes.length > 0 ? (
          <section aria-label="我们的分镜" className="space-y-10 pt-12">
            {featuredScenes.map((photo, index) => (
              <figure key={`${photo.url}-${index}`} className="relative">
                <div className="flex items-baseline justify-between gap-4 pb-3">
                  <span className="text-[10px] tracking-[0.4em] text-[#c9a063]">
                    SCENE {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="text-[10px] tracking-[0.25em] text-white/35 tabular-nums">
                    {String(index + 1).padStart(2, "0")} / {String(photos.length).padStart(2, "0")}
                  </span>
                </div>

                <div className="rounded-[3px] border border-white/10 bg-[#141210] p-1.5 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] sm:p-2">
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#1c1916] sm:aspect-[16/10]">
                    <Image
                      src={photo.url}
                      alt={photo.caption || "我们的合照"}
                      fill
                      unoptimized
                      sizes="(max-width: 768px) 100vw, 768px"
                      className="object-cover transition-transform duration-[1200ms] ease-out hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden
                      className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
                    />
                    {photo.caption ? (
                      <figcaption className="absolute inset-x-0 bottom-0 px-4 pb-3 font-serif text-[13px] leading-6 text-[#f6efe2] sm:px-5 sm:pb-4 sm:text-sm">
                        {photo.caption}
                      </figcaption>
                    ) : null}
                  </div>
                </div>
              </figure>
            ))}
          </section>
        ) : null}

        {/* 分镜表：余下照片用 contact sheet 全部展示 */}
        {contactSheet.length > 0 ? (
          <section aria-label="分镜表" className="mt-16">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-[10px] tracking-[0.45em] text-[#c9a063]/85">
                  CONTACT SHEET · 分镜表
                </p>
                <h2 className="mt-2 font-serif text-2xl text-[#f6efe2]">余下的每一帧</h2>
              </div>
              <span className="text-[10px] text-white/35 tabular-nums">
                {featuredScenes.length + 1} – {photos.length}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {contactSheet.map((photo, index) => (
                <figure
                  key={`${photo.url}-sheet-${index}`}
                  className="rounded-[2px] border border-white/10 bg-[#141210] p-1"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#1c1916]">
                    <Image
                      src={photo.url}
                      alt={photo.caption || "我们的合照"}
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 50vw, 256px"
                      className="object-cover opacity-90 transition-opacity hover:opacity-100"
                    />
                    <span className="absolute top-1.5 left-1.5 rounded-[2px] bg-black/60 px-1.5 py-0.5 text-[9px] tracking-[0.15em] text-[#c9a063]/90 tabular-nums">
                      {String(featuredScenes.length + index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  {photo.caption ? (
                    <figcaption className="px-1.5 pt-1.5 pb-1 text-[10px] leading-4 text-white/55">
                      {photo.caption}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {/* 胶卷横掠：全部照片回放 */}
        {stripPhotos.length > 0 ? (
          <section aria-label="胶卷" className="mt-16">
            <p className="mb-4 text-center text-[10px] tracking-[0.45em] text-[#c9a063]/80">
              FILM STRIP · 胶卷里的我们（共 {stripPhotos.length} 帧）
            </p>
            <div className="relative overflow-hidden rounded-[4px] border border-white/10 bg-[#161311]">
              <SprocketRow />
              <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-2.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {stripPhotos.map((photo, index) => (
                  <div
                    key={`${photo.url}-strip-${index}`}
                    className="relative aspect-[3/4] w-28 shrink-0 snap-start overflow-hidden bg-[#24201c] sm:w-36"
                  >
                    <Image
                      src={photo.url}
                      alt={photo.caption || `胶卷第 ${index + 1} 帧`}
                      fill
                      unoptimized
                      sizes="144px"
                      className="object-cover opacity-90 sepia-[0.15]"
                    />
                    <span className="absolute right-1 bottom-1 text-[8px] tracking-wider text-white/55 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                ))}
              </div>
              <SprocketRow />
            </div>
            <p className="mt-2 text-center text-[10px] tracking-[0.2em] text-white/30">
              左右滑动胶卷 →
            </p>
          </section>
        ) : null}

        {/* 心动瞬间 · 电影台词 */}
        {heartbeats.length > 0 ? (
          <section aria-label="心动瞬间" className="mt-20 border-t border-white/10 pt-12">
            <div className="text-center">
              <p className="text-[10px] tracking-[0.45em] text-[#c9a063]/85">
                HEARTBEAT LINES · 心动台词
              </p>
              <h2 className="mt-3 font-serif text-2xl text-[#f6efe2]">心动瞬间</h2>
            </div>

            <ol className="mt-8 space-y-4">
              {heartbeats.map((beat, index) =>
                index === 0 ? (
                  <li key={beat.id} className="py-4 text-center">
                    <span aria-hidden className="block font-serif text-3xl leading-none text-[#c9a063]/45">
                      &ldquo;
                    </span>
                    <p className="mx-auto mt-2 max-w-xl font-serif text-[19px] leading-9 text-[#f6efe2] sm:text-[22px]">
                      {beat.text}
                    </p>
                    <span
                      aria-hidden
                      className="mx-auto mt-4 block h-px w-8 bg-[#c9a063]/50"
                    />
                  </li>
                ) : (
                  <li
                    key={beat.id}
                    className="flex items-start gap-3 rounded-[2px] border border-white/10 bg-white/[0.035] px-4 py-3.5 sm:px-5"
                  >
                    <span className="mt-0.5 shrink-0 font-serif text-[10px] tracking-[0.15em] text-[#c9a063]/70 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <p className="flex-1 font-serif text-[14px] leading-7 break-words text-white/75">
                      {beat.text}
                    </p>
                  </li>
                ),
              )}
            </ol>
          </section>
        ) : null}

        {/* 上映时间线 */}
        {timeline.length > 0 ? (
          <section aria-label="上映时间线" className="mt-20 border-t border-white/10 pt-12">
            <div className="text-center">
              <p className="text-[10px] tracking-[0.45em] text-[#c9a063]/85">
                TIMELINE · 上映时间线
              </p>
              <h2 className="mt-3 font-serif text-2xl text-[#f6efe2]">那些决定剧情走向的日子</h2>
            </div>

            <ol className="relative mt-9 space-y-8 border-l border-[#c9a063]/30 pl-6 sm:pl-8">
              {timeline.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    aria-hidden
                    className="absolute top-1.5 -left-[1.91rem] h-2 w-2 rounded-full bg-[#c9a063] ring-4 ring-[#0b0a09] sm:-left-[2.41rem]"
                  />
                  <time className="text-[10px] tracking-[0.3em] text-[#c9a063] tabular-nums">
                    {item.date.replaceAll("-", ".")}
                  </time>
                  <h3 className="mt-1.5 font-serif text-base text-[#f6efe2]">{item.title}</h3>
                  {item.description ? (
                    <p className="mt-1.5 text-[13px] leading-6 text-white/60">{item.description}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {/* 人物小传 · 关于我们 */}
        {facts.length > 0 ? (
          <section aria-label="关于我们" className="mt-20 border-t border-white/10 pt-12">
            <div className="text-center">
              <p className="text-[10px] tracking-[0.45em] text-[#c9a063]/85">
                CHARACTER NOTES · 人物小传
              </p>
              <h2 className="mt-3 font-serif text-2xl text-[#f6efe2]">关于我们</h2>
            </div>

            <dl className="mt-8 grid gap-3 sm:grid-cols-2">
              {facts.map((fact, index) => (
                <div
                  key={fact.id}
                  className="rounded-[3px] border border-white/10 bg-white/[0.035] px-4 py-4"
                >
                  <dt className="flex items-baseline gap-2">
                    <span className="font-serif text-[10px] text-[#c9a063]/70 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[10px] tracking-[0.25em] text-[#c9a063]">
                      {fact.label}
                    </span>
                  </dt>
                  <dd className="mt-2 font-serif text-[14px] leading-7 break-words text-white/80">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {/* 待拍清单 · 一起完成的事 */}
        {wishes.length > 0 ? (
          <section aria-label="一起完成的事" className="mt-20 border-t border-white/10 pt-12">
            <div className="text-center">
              <p className="text-[10px] tracking-[0.45em] text-[#c9a063]/85">
                SHOOTING LIST · 待拍清单
              </p>
              <h2 className="mt-3 font-serif text-2xl text-[#f6efe2]">一起完成的事</h2>
              <p className="mt-2 text-[11px] tracking-[0.2em] text-white/40 tabular-nums">
                已杀青 {doneWishes} / {wishes.length}
              </p>
            </div>

            <div className="mx-auto mt-5 h-1 max-w-sm overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#c9a063]"
                style={{ width: `${Math.round((doneWishes / wishes.length) * 100)}%` }}
              />
            </div>

            <ol className="mx-auto mt-7 max-w-xl divide-y divide-white/10 border-y border-white/10">
              {wishes.map((wish, index) => (
                <li key={wish.id} className="flex items-start gap-3 px-1 py-3.5">
                  <span className="w-5 shrink-0 pt-0.5 font-serif text-[11px] text-[#c9a063]/65 tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span
                    aria-hidden
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                      wish.done
                        ? "border-[#c9a063] bg-[#c9a063] text-[#0b0a09]"
                        : "border-white/25 text-transparent"
                    }`}
                  >
                    <Check className="h-3 w-3" />
                  </span>
                  <span
                    className={`flex-1 font-serif text-[14px] leading-6 break-words ${
                      wish.done ? "text-white/45 line-through decoration-[#c9a063]/50" : "text-white/80"
                    }`}
                  >
                    {wish.text}
                  </span>
                  <span
                    className={`shrink-0 pt-0.5 text-[9px] tracking-[0.2em] ${
                      wish.done ? "text-[#c9a063]" : "text-white/30"
                    }`}
                  >
                    {wish.done ? "已杀青" : "待拍摄"}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {/* 独白 */}
        {letter.trim() ? (
          <section aria-label="独白" className="mt-20">
            <div className="relative rounded-[4px] border border-[#c9a063]/25 bg-gradient-to-b from-white/[0.05] to-transparent px-6 py-10 text-center sm:px-12">
              <p className="text-[10px] tracking-[0.45em] text-[#c9a063]/85">MONOLOGUE · 独白</p>
              <div className="mx-auto mt-6 max-w-xl space-y-4 text-left font-serif text-[15px] leading-8 whitespace-pre-wrap text-white/80 sm:text-center">
                {letter}
              </div>
              <p className="mt-7 text-[11px] tracking-[0.3em] text-white/45">
                —— {partnerA} 写给 {partnerB}
              </p>
            </div>
          </section>
        ) : null}

        {/* 片尾字幕 */}
        <section aria-label="片尾" className="mt-20 text-center">
          {ending.trim() ? (
            <p className="mx-auto max-w-lg font-serif text-lg leading-9 whitespace-pre-wrap text-[#f6efe2]">
              {ending}
            </p>
          ) : null}

          <div aria-hidden className="mx-auto mt-10 flex max-w-xs items-center gap-3">
            <span className="h-px flex-1 bg-[#c9a063]/40" />
            <span className="text-[10px] tracking-[0.4em] text-[#c9a063]">THE END</span>
            <span className="h-px flex-1 bg-[#c9a063]/40" />
          </div>

          <dl className="mx-auto mt-8 grid max-w-sm grid-cols-[4.5rem_1fr] gap-x-4 gap-y-2 text-left text-[11px] leading-6">
            <dt className="tracking-[0.3em] text-white/35">主演</dt>
            <dd className="text-white/70">
              {partnerA} &amp; {partnerB}
            </dd>
            <dt className="tracking-[0.3em] text-white/35">摄影</dt>
            <dd className="text-white/70">时光</dd>
            <dt className="tracking-[0.3em] text-white/35">出品</dt>
            <dd className="text-white/70">时屿 · 为你们保存这一刻</dd>
          </dl>

          <p className="mt-8 text-[11px] tracking-[0.2em] text-white/30">
            未完待续 · TO BE CONTINUED
          </p>
        </section>
      </main>
    </div>
  );
}

/** 胶卷齿孔装饰 */
function SprocketRow() {
  return (
    <div aria-hidden className="flex justify-between gap-1 px-2 py-1.5">
      {Array.from({ length: 22 }).map((_, index) => (
        <span key={index} className="h-2 w-3 shrink-0 rounded-[2px] bg-[#0b0a09]" />
      ))}
    </div>
  );
}