import Link from "next/link";
import { CalendarClock, Clock3, Link2Off, Lock } from "lucide-react";

export type StatusScreenProps = {
  kind: "unavailable" | "expired" | "pending" | "closed";
  title: string;
  description: string;
  hint?: string;
};

/** /unavailable 与 /expired 的共用版式：客户侧统一口径，不透露具体原因 */
export function StatusScreen({ kind, title, description, hint }: StatusScreenProps) {
  const Icon =
    kind === "expired"
      ? Clock3
      : kind === "pending"
        ? CalendarClock
        : kind === "closed"
          ? Lock
          : Link2Off;

  return (
    <main className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden px-6 py-16">
      <div
        aria-hidden
        className="bg-rose-soft pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full opacity-60 blur-3xl"
      />

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center text-center">
        <span className="text-muted text-[11px] tracking-[0.4em]">SHIYU · 时屿</span>

        <div className="border-line bg-paper mt-8 grid h-14 w-14 place-items-center rounded-full border">
          <Icon aria-hidden className="text-rose-deep h-6 w-6" />
        </div>

        <h1 className="text-ink mt-6 font-serif text-xl">{title}</h1>
        <p className="text-ink-soft mt-3 text-sm leading-7 break-words">{description}</p>
        {hint ? <p className="text-muted mt-2 text-xs leading-6">{hint}</p> : null}

        <Link
          href="/"
          className="text-rose-deep border-line mt-10 inline-flex min-h-11 items-center rounded-full border px-6 text-xs"
        >
          了解时屿
        </Link>
      </div>
    </main>
  );
}
