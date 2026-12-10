"use client";

import { useState } from "react";

/** 复制客户链接：失败时回退到「已选中，请手动复制」，不静默失败 */
export function CopyLinkButton({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
      window.setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("failed");
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="border-line text-ink-soft hover:text-ink inline-flex items-center rounded-full border px-3 py-1.5 text-xs"
    >
      {state === "copied" ? "已复制" : state === "failed" ? "复制失败，请手动选中" : "复制链接"}
    </button>
  );
}
