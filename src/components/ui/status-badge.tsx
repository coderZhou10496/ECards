import { ORDER_STATUS_LABELS, PAGE_STATUS_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ORDER_TONE: Record<string, string> = {
  PENDING: "border-[#e0d7d1] bg-[#f2f0ee] text-[#5f514b]",
  PRODUCING: "border-[#d5d0f0] bg-[#eceaf8] text-[#4a428f]",
  TO_DELIVER: "border-[#c8d5f2] bg-[#e8eefb] text-[#29488f]",
  COMPLETED: "border-[#c2dfc9] bg-[#e9f5ec] text-[#256333]",
  CANCELLED: "border-[#e6cfcf] bg-[#f4eded] text-[#8a4f4f]",
};

const ORDER_DOT_TONE: Record<string, string> = {
  PENDING: "bg-[#8b7d76]",
  PRODUCING: "bg-[#6a60b5]",
  TO_DELIVER: "bg-[#3f66b8]",
  COMPLETED: "bg-[#2f8a45]",
  CANCELLED: "bg-[#a55b5b]",
};

const PAGE_TONE: Record<string, string> = {
  DRAFT: "border-[#e4ddd7] bg-[#f2f0ee] text-[#6b625f]",
  PUBLISHED: "border-[#bfe0c8] bg-[#e9f5ec] text-[#2f6b3c]",
  EXPIRED: "border-[#efd2bb] bg-[#f4eded] text-[#8a5555]",
  ARCHIVED: "border-[#d8d8d8] bg-[#ececec] text-[#6b6b6b]",
};

const PAGE_DOT_TONE: Record<string, string> = {
  DRAFT: "bg-[#8b7d76]",
  PUBLISHED: "bg-[#2f8a45]",
  EXPIRED: "bg-[#c06a27]",
  ARCHIVED: "bg-[#7a7a7a]",
};

export function StatusBadge({
  kind,
  status,
  size = "sm",
}: {
  kind: "order" | "page";
  status: string;
  size?: "sm" | "lg";
}) {
  const labels = kind === "order" ? ORDER_STATUS_LABELS : PAGE_STATUS_LABELS;
  const tones = kind === "order" ? ORDER_TONE : PAGE_TONE;
  const dots = kind === "order" ? ORDER_DOT_TONE : PAGE_DOT_TONE;
  const label = (labels as Record<string, string>)[status] ?? status;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full whitespace-nowrap",
        size === "lg"
          ? "gap-2 border px-3.5 py-1.5 text-sm font-semibold shadow-[0_4px_12px_rgba(80,50,40,0.08)] sm:text-base"
          : "px-2.5 py-1 text-[11px] font-medium",
        tones[status] ?? "bg-paper-deep text-ink-soft",
      )}
    >
      {size === "lg" ? (
        <span
          aria-hidden
          className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", dots[status] ?? "bg-current")}
        />
      ) : null}
      {label}
    </span>
  );
}
