/** 后台通用样式片段：集中维护，避免每个表单各写一套 input/button */

export const inputClass =
  "border-line text-ink placeholder:text-muted/60 focus:border-rose/60 focus:ring-rose/15 w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none transition focus:ring-2 disabled:opacity-60";

export const labelClass = "text-ink-soft block text-xs font-medium";

export const primaryButtonClass =
  "bg-rose-deep hover:bg-rose inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClass =
  "border-line text-ink-soft hover:border-rose/40 hover:text-rose-deep inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const dangerButtonClass =
  "border-[#e6c3c3] text-[#9b3b3b] hover:bg-[#fdf0f0] inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const cardClass = "border-line rounded-2xl border bg-white";

export const tableClass = "w-full border-collapse text-sm";

export const thClass = "text-muted border-line border-b px-4 py-3 text-left text-xs font-medium";

export const tdClass = "border-line text-ink-soft border-b px-4 py-3 align-middle text-sm";
