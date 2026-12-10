import { formatMonthDay } from "@/lib/love-days";
import type { TimelineItem } from "@/lib/validators/page-config.schema";

/** 时间轴：按日期正序，故事自然向前；日期用紧凑格式，正文自动换行不溢出 */
export function LoveTimeline({ items }: { items: TimelineItem[] }) {
  if (items.length === 0) return null;

  const sorted = [...items].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1));

  return (
    <section aria-label="重要时刻" className="mt-14">
      <h2 className="text-ink mb-6 font-serif text-lg">重要时刻</h2>

      <ol className="border-line relative ml-1 border-l pl-5">
        {sorted.map((item) => (
          <li key={item.id} className="relative pb-7 last:pb-0">
            <span
              aria-hidden
              className="bg-rose ring-paper absolute top-1.5 -left-[1.4rem] h-2.5 w-2.5 rounded-full ring-4"
            />
            <time
              dateTime={item.date}
              className="text-rose-deep text-xs tracking-widest tabular-nums"
            >
              {formatMonthDay(item.date)}
            </time>
            <p className="text-ink mt-1 text-sm font-medium">{item.title}</p>
            {item.description ? (
              <p className="text-ink-soft mt-1 text-xs leading-6 break-words">{item.description}</p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
