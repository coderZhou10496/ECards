"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api-client";
import { PAGE_STATUS_LABELS } from "@/lib/constants";
import { PAGE_ACTION_HINTS, PAGE_ACTION_LABELS, type PageAction } from "@/lib/page-status";
import {
  dangerButtonClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import type { PageStatusKey } from "@/types/api";

/**
 * 网页状态操作面板（客户端）。
 * 可执行动作由服务端按「当前状态 + 角色权限」算好后传入，这里只负责二次确认与提交；
 * 真正的合法性与权限校验在 transitionPageStatus 内，前端改请求绕不过去。
 */
export function PageStatusActions({
  pageId,
  current,
  actions,
}: {
  pageId: string;
  current: PageStatusKey;
  actions: PageAction[];
}) {
  const router = useRouter();
  const [target, setTarget] = useState<PageAction | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!target || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      await apiRequest(`/api/admin/pages/${pageId}/status`, {
        method: "POST",
        json: { action: target, note: note.trim() || undefined },
      });
      setTarget(null);
      setNote("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "操作失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  if (actions.length === 0) {
    return <p className="text-muted text-xs">当前状态没有可执行的操作。</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            onClick={() => {
              setTarget(action);
              setError(null);
            }}
            className={
              action === "publish"
                ? primaryButtonClass
                : action === "archive"
                  ? dangerButtonClass
                  : secondaryButtonClass
            }
          >
            {PAGE_ACTION_LABELS[action]}
          </button>
        ))}
      </div>

      {target ? (
        <div className="border-line bg-paper-deep/40 space-y-3 rounded-xl border p-3">
          <p className="text-ink-soft text-xs leading-6">
            确认对当前网页执行「{PAGE_ACTION_LABELS[target]}」？
            {PAGE_ACTION_HINTS[target]}
          </p>

          <label className="block space-y-1">
            <span className="text-muted text-[11px]">备注（可选，写入操作日志）</span>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={200}
              className={inputClass}
              placeholder="例如：客户要求先下线修改"
            />
          </label>

          {error ? <p className="text-danger text-xs">{error}</p> : null}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={submitting}
              className={target === "archive" ? dangerButtonClass : primaryButtonClass}
            >
              {submitting ? "提交中…" : `确认${PAGE_ACTION_LABELS[target]}`}
            </button>
            <button
              type="button"
              onClick={() => {
                setTarget(null);
                setNote("");
                setError(null);
              }}
              disabled={submitting}
              className={secondaryButtonClass}
            >
              取消
            </button>
          </div>
        </div>
      ) : null}

      <p className="text-muted text-[11px]">
        当前状态：{PAGE_STATUS_LABELS[current]}
        。发布后客户可凭链接访问；下架与归档都会让链接立即失效。
      </p>
    </div>
  );
}
