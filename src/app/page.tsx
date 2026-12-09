import Link from "next/link";

export default function HomePage() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-16">
      {/* 背景光晕：纯 CSS，不加载图片 */}
      <div
        aria-hidden
        className="bg-rose-soft pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full opacity-70 blur-3xl"
      />
      <div
        aria-hidden
        className="bg-paper-deep pointer-events-none absolute right-0 bottom-0 h-72 w-72 translate-x-1/4 translate-y-1/4 rounded-full blur-2xl"
      />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <span className="text-muted text-xs tracking-[0.4em]">SHIYU · 时屿</span>

        <h1 className="text-ink mt-6 font-serif text-3xl leading-snug sm:text-4xl">
          把重要的日子
          <br />
          留在时屿
        </h1>

        <p className="text-ink-soft mt-5 text-sm leading-7">
          为相爱的人、为生日与节日，做一张只属于你们的纪念网页。
          <br />
          客户通过专属链接或二维码访问，无需注册登录。
        </p>

        <Link
          href="/admin/login"
          className="bg-rose hover:bg-rose-deep focus-visible:bg-rose-deep mt-10 inline-flex h-12 items-center justify-center rounded-full px-8 text-sm font-medium text-white transition-colors"
        >
          商家登录
        </Link>

        <p className="text-muted mt-6 text-xs">客户网页需通过商家交付的专属链接访问</p>
      </div>
    </main>
  );
}
