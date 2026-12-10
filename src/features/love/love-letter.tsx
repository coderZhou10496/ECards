/** 情书：纯文本渲染（不解析 HTML），保留换行；长段落自动换行，不做横向滚动 */
export function LoveLetter({ letter }: { letter: string }) {
  if (!letter.trim()) return null;

  return (
    <section aria-label="写给你" className="mt-14">
      <h2 className="text-ink mb-5 font-serif text-lg">写给你</h2>

      <div className="border-line bg-paper-deep/60 rounded-2xl border px-5 py-6">
        <p className="text-ink-soft font-serif text-[15px] leading-8 break-words whitespace-pre-wrap">
          {letter}
        </p>
      </div>
    </section>
  );
}
