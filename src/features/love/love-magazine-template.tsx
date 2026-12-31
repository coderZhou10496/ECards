import Image from "next/image";
import { Check } from "lucide-react";
import { formatChineseDate } from "@/lib/love-days";
import { TemplateMusic } from "./template-music";
import type { LoveTemplateProps } from "./template-types";

/**
 * 恋爱纪念日 · 温柔画册（love-v2）
 * 奶油纸色 + 酒红衬线，像一本翻开的独立杂志：
 * 大图封面 → 卷首语 → 恋爱数字 → 拼贴相册 → 心动瞬间 → 关于我们 → 目录式时间轴 → 心愿清单 → 信笺（最后一章） → 尾页。
 * 纯服务端渲染，无客户端状态；有背景音乐时只多一个播放按钮。
 */
export function LoveMagazineTemplate({
  config,
  coverUrl,
  musicUrl,
  days,
  photos,
  preview = false,
}: LoveTemplateProps) {
  const { partnerA, partnerB, startDate, letter, ending, timeline, facts, wishes, heartbeats } =
    config;
  const topPadding = preview ? "pt-9" : "";
  const doneWishes = wishes.filter((wish) => wish.done).length;

  // 相册按 1 大 + 双列拼贴排列：第一张做跨栏主图，其余两两成对；最后落单的一张做整行宽图
  const [leadPhoto, ...restPhotos] = photos;
  const pairs: (typeof photos)[] = [];
  for (let i = 0; i < restPhotos.length; i += 2) {
    pairs.push(restPhotos.slice(i, i + 2));
  }

  return (
    <div className={`relative min-h-dvh overflow-x-hidden bg-[#f6f0e6] text-[#2b2723] ${topPadding}`}>
      {musicUrl ? <TemplateMusic src={musicUrl} tone="light" preview={preview} /> : null}

      {/* 封面：画册封面式排版 */}
      <section className="relative flex min-h-[92dvh] flex-col justify-end overflow-hidden bg-[#e9dfd1]">
        {coverUrl ? (
          <Image
            src={coverUrl}
            alt=""
            aria-hidden
            fill
            priority
            unoptimized
            sizes="100vw"
            className="object-cover object-center"
          />
        ) : null}
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-[#f6f0e6] via-[#f6f0e6]/45 to-black/10"
        />

        <div className="relative z-10 mx-auto w-full max-w-4xl px-6 pt-24 pb-10">
          <div className="flex items-center gap-3 text-[10px] tracking-[0.35em] text-[#7a3b33]">
            <span>SHIYU LOVE JOURNAL</span>
            <span aria-hidden className="h-px flex-1 bg-[#7a3b33]/30" />
            <span>VOL. 01</span>
          </div>

          <h1 className="mt-5 font-serif text-[2.35rem] leading-[1.15] tracking-wide text-[#241d18] sm:text-6xl">
            {partnerA}
            <span className="mx-2 align-middle text-2xl text-[#9c3d34] sm:text-4xl">&amp;</span>
            {partnerB}
          </h1>

          <p className="mt-4 max-w-md font-serif text-sm leading-7 text-[#5a4c40]">
            {days > 0 ? (
              <>
                这是我们在一起的第
                <span className="mx-1 text-lg font-semibold text-[#9c3d34] tabular-nums">
                  {days}
                </span>
                天，
              </>
            ) : (
              "从今天起，"
            )}
            把和你有关的日子，一页一页装订成册。
          </p>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#7a3b33]/25 bg-[#fffaf2]/75 px-4 py-1.5 text-[11px] tracking-wide text-[#7a3b33] backdrop-blur">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#9c3d34]" />
            始于 {formatChineseDate(startDate)}
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-4xl px-6 pb-24">
        {/* 卷首语 */}
        <section aria-label="卷首语" className="border-b border-[#d9cbb8] py-12 text-center">
          <p className="text-[10px] tracking-[0.4em] text-[#9c3d34]">PREFACE · 卷首语</p>
          <p className="mx-auto mt-4 max-w-lg font-serif text-[15px] leading-8 text-[#4a3c31] sm:text-base">
            有些瞬间很小，小到只是一起做饭、一起等雨停；
            <br className="hidden sm:block" />
            可当它们排在一起，就成了我们最舍不得合上的一本画册。
          </p>
        </section>

        {/* 恋爱数字 */}
        <dl className="grid grid-cols-4 gap-2 border-b border-[#d9cbb8] py-7 text-center">
          <div>
            <dt className="text-[10px] tracking-[0.2em] text-[#8a7a6b]">在一起</dt>
            <dd className="mt-1.5 font-serif text-xl text-[#9c3d34] tabular-nums sm:text-2xl">
              {days > 0 ? days : "—"}
              <span className="ml-0.5 font-sans text-[10px]">天</span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-[0.2em] text-[#8a7a6b]">相册页数</dt>
            <dd className="mt-1.5 font-serif text-xl text-[#9c3d34] tabular-nums sm:text-2xl">
              {photos.length}
              <span className="ml-0.5 font-sans text-[10px]">张</span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-[0.2em] text-[#8a7a6b]">重要时刻</dt>
            <dd className="mt-1.5 font-serif text-xl text-[#9c3d34] tabular-nums sm:text-2xl">
              {timeline.length}
              <span className="ml-0.5 font-sans text-[10px]">个</span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-[0.2em] text-[#8a7a6b]">已实现心愿</dt>
            <dd className="mt-1.5 font-serif text-xl text-[#9c3d34] tabular-nums sm:text-2xl">
              {doneWishes}
              <span className="font-sans text-[10px] text-[#8a7a6b]">/{wishes.length}</span>
            </dd>
          </div>
        </dl>

        {/* 相册：主图 + 双列拼贴 */}
        {photos.length > 0 ? (
          <section aria-label="我们的相册" className="pt-12">
            <header className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[10px] tracking-[0.4em] text-[#9c3d34]">CHAPTER 01 · 日常切片</p>
                <h2 className="mt-2 font-serif text-2xl text-[#241d18]">和你的每一页</h2>
              </div>
              <span className="text-[11px] text-[#8a7a6b]">共 {photos.length} 帧</span>
            </header>

            {leadPhoto ? (
              <figure className="mt-6">
                <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-[#e5dacb] shadow-[0_18px_40px_-24px_rgba(60,40,20,0.45)] sm:aspect-[16/10]">
                  <Image
                    src={leadPhoto.url}
                    alt={leadPhoto.caption || "我们的合照"}
                    fill
                    unoptimized
                    sizes="(max-width: 896px) 100vw, 896px"
                    className="object-cover"
                  />
                </div>
                {leadPhoto.caption ? (
                  <figcaption className="mt-3 font-serif text-xs text-[#7a6a5c]">
                    — {leadPhoto.caption}
                  </figcaption>
                ) : null}
              </figure>
            ) : null}

            <div className="mt-6 space-y-6">
              {pairs.map((pair, pairIndex) => {
                const single = pair.length === 1;
                return (
                  <div
                    key={pairIndex}
                    className={single ? "grid gap-4" : "grid gap-4 sm:grid-cols-2 sm:gap-6"}
                  >
                    {pair.map((photo, index) => (
                      <figure
                        key={`${photo.url}-${pairIndex}-${index}`}
                        className={!single && index === 1 ? "sm:mt-10" : ""}
                      >
                        <div
                          className={`relative overflow-hidden rounded-sm bg-[#e5dacb] shadow-[0_14px_30px_-22px_rgba(60,40,20,0.45)] ${
                            single
                              ? "aspect-[16/10]"
                              : index === 0
                                ? "aspect-[4/5]"
                                : "aspect-[4/5] sm:aspect-square"
                          }`}
                        >
                          <Image
                            src={photo.url}
                            alt={photo.caption || "我们的合照"}
                            fill
                            unoptimized
                            sizes="(max-width: 640px) 100vw, 420px"
                            className="object-cover transition-transform duration-700 hover:scale-[1.03]"
                          />
                        </div>
                        {photo.caption ? (
                          <figcaption className="mt-2.5 font-serif text-xs leading-5 text-[#7a6a5c]">
                            {photo.caption}
                          </figcaption>
                        ) : null}
                      </figure>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* 心动瞬间 · 小情话 */}
        {heartbeats.length > 0 ? (
          <section aria-label="心动瞬间" className="mt-20 border-t border-[#d9cbb8] pt-12">
            <p className="text-[10px] tracking-[0.4em] text-[#9c3d34]">
              CHAPTER 02 · HEARTBEATS
            </p>
            <h2 className="mt-2 font-serif text-2xl text-[#241d18]">心动瞬间</h2>
            <p className="mt-2 text-[12px] leading-6 text-[#8a7a6b]">
              想对你说的小情话，都写在这里。
            </p>

            <ul className="mt-7 space-y-0">
              {heartbeats.map((beat, index) => (
                <li
                  key={beat.id}
                  className={`border-b border-[#d9cbb8] py-5 ${
                    index === 0 ? "border-t" : ""
                  } ${index % 2 === 1 ? "sm:pl-12" : ""}`}
                >
                  <div className="flex items-start gap-4">
                    <span className="mt-1 shrink-0 font-serif text-[11px] text-[#9c3d34]/70 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span
                        aria-hidden
                        className={`block font-serif leading-none text-[#9c3d34]/20 ${
                          index === 0 ? "text-4xl" : "text-2xl"
                        }`}
                      >
                        &ldquo;
                      </span>
                      <p
                        className={`font-serif break-words text-[#3d3128] ${
                          index === 0
                            ? "mt-1 text-[19px] leading-9 sm:text-[22px]"
                            : "mt-1 text-[15px] leading-8"
                        }`}
                      >
                        {beat.text}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* 关于我们 · 恋爱档案 */}
        {facts.length > 0 ? (
          <section aria-label="关于我们" className="mt-20 border-t border-[#d9cbb8] pt-12">
            <p className="text-[10px] tracking-[0.4em] text-[#9c3d34]">
              CHAPTER 03 · ABOUT US
            </p>
            <h2 className="mt-2 font-serif text-2xl text-[#241d18]">关于我们</h2>
            <p className="mt-2 text-[12px] leading-6 text-[#8a7a6b]">
              一些关于「{partnerA} 和 {partnerB}」的固定答案，写在属于我们的档案里。
            </p>

            <dl className="mt-6 grid gap-x-8 gap-y-0 sm:grid-cols-2">
              {facts.map((fact, index) => (
                <div
                  key={fact.id}
                  className="border-b border-dashed border-[#d9cbb8] py-4 first:sm:border-t-0"
                >
                  <dt className="flex items-baseline gap-2">
                    <span className="font-serif text-[11px] text-[#9c3d34]/70 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[11px] tracking-[0.15em] text-[#7a3b33]">
                      {fact.label}
                    </span>
                  </dt>
                  <dd className="mt-1.5 pl-7 font-serif text-[14px] leading-7 break-words text-[#3d3128]">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {/* 目录式时间轴 */}
        {timeline.length > 0 ? (
          <section aria-label="我们的时间轴" className="mt-16 border-t border-[#d9cbb8] pt-12">
            <p className="text-[10px] tracking-[0.4em] text-[#9c3d34]">
              CHAPTER 04 · CONTENTS
            </p>
            <h2 className="mt-2 font-serif text-2xl text-[#241d18]">我们走过的那几章</h2>

            <ol className="mt-6 divide-y divide-[#d9cbb8]">
              {timeline.map((item, index) => (
                <li key={item.id} className="flex gap-4 py-5 sm:gap-6">
                  <span className="w-7 shrink-0 font-serif text-sm text-[#9c3d34] tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h3 className="font-serif text-base text-[#241d18]">{item.title}</h3>
                      <time className="text-[11px] tracking-wider text-[#8a7a6b]">
                        {formatChineseDate(item.date)}
                      </time>
                    </div>
                    {item.description ? (
                      <p className="mt-1.5 text-[13px] leading-6 text-[#5a4c40]">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {/* 心愿清单 */}
        {wishes.length > 0 ? (
          <section aria-label="一起完成的事" className="mt-16 border-t border-[#d9cbb8] pt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[10px] tracking-[0.4em] text-[#9c3d34]">
                  CHAPTER 05 · WISH LIST
                </p>
                <h2 className="mt-2 font-serif text-2xl text-[#241d18]">一起完成的事</h2>
              </div>
              <span className="text-[11px] tracking-wider text-[#8a7a6b] tabular-nums">
                已实现 {doneWishes} / {wishes.length}
              </span>
            </div>

            <div className="mt-5 h-1 w-full overflow-hidden rounded-full bg-[#e2d5c3]">
              <div
                className="h-full rounded-full bg-[#9c3d34]"
                style={{ width: `${Math.round((doneWishes / wishes.length) * 100)}%` }}
              />
            </div>

            <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {wishes.map((wish) => (
                <li
                  key={wish.id}
                  className="flex items-start gap-3 border-b border-dashed border-[#e2d5c3] pb-3"
                >
                  <span
                    aria-hidden
                    className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                      wish.done
                        ? "border-[#9c3d34] bg-[#9c3d34] text-[#fffaf2]"
                        : "border-[#c9b8a3] text-transparent"
                    }`}
                  >
                    <Check className="h-3 w-3" />
                  </span>
                  <span
                    className={`flex-1 font-serif text-[14px] leading-6 break-words ${
                      wish.done ? "text-[#8a7a6b] line-through decoration-[#9c3d34]/40" : "text-[#3d3128]"
                    }`}
                  >
                    {wish.text}
                  </span>
                  {wish.done ? (
                    <span className="shrink-0 pt-0.5 text-[10px] tracking-wider text-[#9c3d34]/75">
                      已实现
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* 信笺 */}
        {letter.trim() ? (
          <section aria-label="写给你" className="mt-16">
            <div className="relative overflow-hidden rounded-2xl border border-[#e2d5c3] bg-[#fffaf2] px-6 py-9 shadow-[0_20px_50px_-32px_rgba(60,40,20,0.5)] sm:px-10">
              <span
                aria-hidden
                className="absolute top-5 right-6 font-serif text-5xl leading-none text-[#9c3d34]/15"
              >
                &rdquo;
              </span>
              <p className="text-[10px] tracking-[0.4em] text-[#9c3d34]">
                CHAPTER 06 · A LETTER
              </p>
              <h2 className="mt-2 font-serif text-2xl text-[#241d18]">写给你</h2>
              <div className="mt-5 space-y-4 font-serif text-[15px] leading-8 whitespace-pre-wrap text-[#3d3128]">
                {letter}
              </div>
              <p className="mt-7 text-right font-serif text-xs tracking-widest text-[#8a7a6b]">
                {partnerA} 致 {partnerB}
              </p>
            </div>
          </section>
        ) : null}

        {/* 尾页 */}
        <section aria-label="尾页" className="mt-16 text-center">
          <div aria-hidden className="mx-auto h-px w-10 bg-[#9c3d34]/40" />
          {ending.trim() ? (
            <p className="mx-auto mt-5 max-w-md font-serif text-base leading-8 whitespace-pre-wrap text-[#3d3128]">
              {ending}
            </p>
          ) : null}
          <p className="mt-10 text-[10px] tracking-[0.4em] text-[#9c3d34]">TO BE CONTINUED</p>
          <p className="mt-2 text-[11px] leading-6 text-[#8a7a6b]">时屿 · 为你们保存这一刻</p>
        </section>
      </main>
    </div>
  );
}