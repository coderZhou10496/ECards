import { ORDER_STATUS_LABELS, PAGE_STATUS_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const ORDER_TONE: Record<string, string> = {
  PENDING: "bg-[#f2f0ee] text-[#6b625f]",
  ASSET_PENDING: "bg-[#fdf3e3] text-[#8a5a12]",
  ASSET_COLLECTED: "bg-[#e8f2f7] text-[#2f6478]",
  PRODUCING: "bg-[#eceaf8] text-[#4e4694]",
  REVIEWING: "bg-[#f6ecf8] text-[#7a3f8c]",
  TO_DELIVER: "bg-[#e8eefb] text-[#2f4f95]",
  COMPLETED: "bg-[#e9f5ec] text-[#2f6b3c]",
  CANCELLED: "bg-[#f4eded] text-[#8a5555]",
  AFTER_SALES: "bg-[#fdf0e7] text-[#96531f]",
};

const PAGE_TONE: Record<string, string> = {
  DRAFT: "bg-[#f2f0ee] text-[#6b625f]",
  PUBLISHED: "bg-[#e9f5ec] text-[#2f6b3c]",
  PAUSED: "bg-[#fdf3e3] text-[#8a5a12]",
  EXPIRED: "bg-[#f4eded] text-[#8a5555]",
  ARCHIVED: "bg-[#ececec] text-[#6b6b6b]",
};

export function StatusBadge({ kind, status }: { kind: "order" | "page"; status: string }) {
  const labels = kind === "order" ? ORDER_STATUS_LABELS : PAGE_STATUS_LABELS;
  const tones = kind === "order" ? ORDER_TONE : PAGE_TONE;
  const label = (labels as Record<string, string>)[status] ?? status;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
        tones[status] ?? "bg-paper-deep text-ink-soft",
      )}
    >
      {label}
    </span>
  );
}
