"use client";

import { useEffect, useState } from "react";

const WECHAT_ID = "zhou10496";

const TEMPLATE_GROUPS = [
  {
    theme: "恋爱纪念日",
    subtitle: "把一起走过的日子，做成一本可以翻开的纪念册",
    templates: [
      {
        code: "love-v4",
        name: "时光纪念册",
        description: "温暖电影感，8 个章节记录从初遇到周年的一路相伴。",
        href: "/templates/love-v4",
        tone: "from-[#f7e4d8] via-[#fdf6ee] to-[#efe2cf]",
        accent: "#9B625D",
        mark: "纪念册",
        dark: false,
      },
      {
        code: "love-v5",
        name: "时光放映厅",
        description: "深色电影叙事，片头、剧照与胶片画廊，把故事慢慢放映。",
        href: "/templates/love-v5",
        tone: "from-[#2c2523] via-[#1b1716] to-[#3a2c28]",
        accent: "#d9b18c",
        mark: "放映厅",
        dark: true,
      },
    ],
  },
  {
    theme: "恋爱表白",
    subtitle: "把攒了很久的喜欢，认真地说给你听",
    templates: [
      {
        code: "confession-v1",
        name: "电影告白",
        description: "从相遇、心动到正式告白，带有「我愿意 / 让我想想」的回应。",
        href: "/templates/confession-v1",
        tone: "from-[#e7edf0] via-[#f8faf9] to-[#e6e0d8]",
        accent: "#6b7f8a",
        mark: "电影告白",
        dark: false,
      },
      {
        code: "confession-v2",
        name: "一封写给你的信",
        description: "复古信笺风格，拆开信封，读完藏在纸上的心意。",
        href: "/templates/confession-v2",
        tone: "from-[#efe3cf] via-[#faf4e9] to-[#e4d2b8]",
        accent: "#9a6b4a",
        mark: "手写信笺",
        dark: false,
      },
    ],
  },
] as const;

export default function HomePage() {
  const [contactOpen, setContactOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!contactOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setContactOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [contactOpen]);

  const copyWechat = async () => {
    try {
      await navigator.clipboard.writeText(WECHAT_ID);
      setCopied(true);
    } catch {
      const input = document.createElement("textarea");
      input.value = WECHAT_ID;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(ok);
    }
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="relative min-h-dvh overflow-hidden pb-20">
      {/* 背景光晕：纯 CSS，不加载图片 */}
      <div
        aria-hidden
        className="bg-rose-soft pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full opacity-70 blur-3xl"
      />
      <div
        aria-hidden
        className="bg-paper-deep pointer-events-none absolute top-1/3 -right-20 h-72 w-72 rounded-full opacity-60 blur-3xl"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <span className="text-muted text-xs tracking-[0.4em]">SHIYU · 时屿</span>
        <button
          type="button"
          onClick={() => setContactOpen(true)}
          className="border-rose/40 text-rose hover:bg-rose hover:text-white inline-flex h-10 items-center rounded-full border bg-white/60 px-5 text-sm font-medium transition-colors"
        >
          联系商家
        </button>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center px-6 pt-12 pb-16 text-center sm:pt-20 sm:pb-24">
        <p className="text-rose mb-4 text-xs tracking-[0.32em] sm:text-sm">时光有序，灵感有屿。</p>
        <h1 className="text-ink font-serif text-4xl leading-snug sm:text-5xl">
          把重要的日子
          <br />
          留在时屿
        </h1>
        <p className="text-ink-soft mt-6 max-w-xl text-sm leading-8 sm:text-base">
          为相爱的人、为生日与节日，做一张只属于你们的纪念网页。
          <br className="hidden sm:block" />
          选一款喜欢的模板，剩下的故事由你们来填写。
        </p>
        <p className="text-muted mt-6 text-xs">
          客户网页通过专属链接或二维码访问，无需注册登录
        </p>
      </section>

      <section id="templates" className="relative z-10 mx-auto w-full max-w-6xl px-6">
        <div className="text-center">
          <p className="text-rose text-xs tracking-[0.3em]">TEMPLATES · 网页模板</p>
          <h2 className="text-ink mt-3 font-serif text-2xl sm:text-3xl">
            选一款喜欢的模板，看看你们的故事
          </h2>
          <p className="text-ink-soft mt-3 text-sm">
            点击任意模板即可打开完整示例页，模板中的图片与文字都可以替换为你们自己的内容。
          </p>
        </div>

        <div className="mt-12 space-y-14">
          {TEMPLATE_GROUPS.map((group) => (
            <div key={group.theme}>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 className="text-ink font-serif text-xl">{group.theme}</h3>
                  <p className="text-muted mt-1 text-xs sm:text-sm">{group.subtitle}</p>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                {group.templates.map((template) => (
                  <a
                    key={template.code}
                    href={template.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group border-ink/10 hover:border-rose/50 focus-visible:border-rose relative flex flex-col overflow-hidden rounded-3xl border bg-white shadow-[0_18px_50px_-34px_rgba(81,70,61,0.5)] transition-all hover:-translate-y-0.5 hover:shadow-[0_24px_60px_-32px_rgba(81,70,61,0.45)]"
                  >
                    <div
                      className={`relative flex h-44 items-center justify-center bg-gradient-to-br ${template.tone} sm:h-52`}
                    >
                      <span
                        aria-hidden
                        className="absolute inset-3 rounded-2xl border"
                        style={{ borderColor: template.dark ? "rgba(255,255,255,0.18)" : "rgba(155,98,93,0.16)" }}
                      />
                      <div className="relative text-center">
                        <span
                          className="text-xs tracking-[0.3em]"
                          style={{ color: template.dark ? "rgba(255,255,255,0.55)" : "rgba(81,70,61,0.55)" }}
                        >
                          {template.code.toUpperCase()}
                        </span>
                        <p
                          className="mt-3 px-6 font-serif text-2xl sm:text-3xl"
                          style={{ color: template.dark ? "#f4e7da" : "#51463d" }}
                        >
                          {template.name}
                        </p>
                        <span
                          className="mt-4 inline-flex rounded-full px-3 py-1 text-[10px] tracking-[0.2em]"
                          style={{
                            color: template.accent,
                            backgroundColor: template.dark
                              ? "rgba(255,255,255,0.1)"
                              : "rgba(255,255,255,0.62)",
                          }}
                        >
                          {template.mark}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <p className="text-ink-soft text-sm leading-7">{template.description}</p>
                      <span className="text-rose mt-5 inline-flex items-center gap-1.5 text-sm font-medium">
                        查看模板示例
                        <span aria-hidden className="transition-transform group-hover:translate-x-1">
                          →
                        </span>
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="border-ink/10 mt-16 flex flex-col items-center justify-between gap-4 rounded-3xl border bg-white/70 px-7 py-7 text-center sm:flex-row sm:text-left">
          <div>
            <p className="text-ink font-serif text-lg">选好了模板，想定制属于你们的网页？</p>
            <p className="text-ink-soft mt-1.5 text-sm">添加商家微信，沟通模板与资料填写方式。</p>
          </div>
          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="bg-rose hover:bg-rose-deep inline-flex h-11 shrink-0 items-center justify-center rounded-full px-7 text-sm font-medium text-white transition-colors"
          >
            联系商家
          </button>
        </div>
      </section>

      <footer className="text-muted relative z-10 mt-14 text-center text-xs">
        <p>© 时屿 SHIYU · 把重要的日子留在时屿</p>
        <p className="mt-2">
          <a
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-ink hover:underline"
          >
            豫ICP备2026070911号-1
          </a>
        </p>
      </footer>

      {contactOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2f2620]/35 px-5 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-title"
          onClick={() => setContactOpen(false)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl bg-[#fffdf8] p-7 shadow-[0_30px_80px_-30px_rgba(47,38,32,0.5)]"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setContactOpen(false)}
              className="text-muted hover:text-ink absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-lg transition-colors"
            >
              ×
            </button>

            <p className="text-rose text-xs tracking-[0.3em]">CONTACT · 联系商家</p>
            <h2 id="contact-title" className="text-ink mt-3 font-serif text-2xl">
              添加商家微信
            </h2>
            <p className="text-ink-soft mt-2 text-sm leading-7">
              复制微信号后，在微信中搜索添加，备注「纪念网页」即可。
            </p>

            <div className="border-rose/20 bg-rose-soft/40 mt-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-muted text-[11px]">微信号</p>
                <p className="text-ink mt-0.5 truncate font-mono text-lg font-semibold tracking-wide">
                  {WECHAT_ID}
                </p>
              </div>
              <button
                type="button"
                onClick={copyWechat}
                className="bg-rose hover:bg-rose-deep inline-flex h-9 shrink-0 items-center justify-center rounded-full px-4 text-xs font-medium text-white transition-colors"
              >
                {copied ? "已复制" : "点击复制"}
              </button>
            </div>
            <p
              aria-live="polite"
              className={`text-rose mt-3 text-center text-xs transition-opacity ${copied ? "opacity-100" : "opacity-0"}`}
            >
              微信号已复制，去微信添加好友吧
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}