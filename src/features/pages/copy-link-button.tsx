"use client";

import { useState } from "react";

/**
 * 复制客户链接：失败时回退到「已选中，请手动复制」，不静默失败。
 * 注意：navigator.clipboard 只在 HTTPS / localhost 下可用；
 * 通过 http://<IP> 访问时自动退回 textarea + execCommand('copy')。
 */
export function CopyLinkButton({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        legacyCopy(url);
      }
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

function legacyCopy(text: string) {
  const el = document.createElement("textarea");
  el.value = text;
  el.setAttribute("readonly", "");
  el.style.position = "fixed";
  el.style.opacity = "0";
  document.body.appendChild(el);
  el.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(el);
  if (!ok) throw new Error("copy failed");
}