"use client";

/** 轻量 Toast：固定在页面顶部居中，由调用方控制显示时长 */
export function Toast({ toast }: { toast: { type: "ok" | "error"; text: string } | null }) {
  if (!toast) return null;
  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      aria-live="polite"
      className="pointer-events-none fixed top-5 left-1/2 z-50 -translate-x-1/2 px-4"
    >
      <div
        className={
          toast.type === "error"
            ? "rounded-full bg-[#9b3b3b] px-4 py-2 text-xs text-white shadow-lg"
            : "rounded-full bg-[#2f6b3c] px-4 py-2 text-xs text-white shadow-lg"
        }
      >
        {toast.text}
      </div>
    </div>
  );
}