"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api-client";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui/styles";

/**
 * 生效日期排期：留空/今天 = 立即开启，未来日期 = 到当天 0 点才对外开启。
 * 网页状态仍是四态（草稿/已发布/已到期/已归档），「未生效」只由日期推导，不是新状态。
 */
export function PageScheduleForm({
  pageId,
  effectiveFrom,
  expireOn,
}: {
  pageId: string;
  /** 当前生效日期 YYYY-MM-DD（Asia/Shanghai） */
  effectiveFrom: string;
  /** 到期日 YYYY-MM-DD，用于提示与 input 上限 */
  expireOn: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(effectiveFrom);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setSaved(false);

    try {
      await apiRequest(`/api/admin/pages/${pageId}`, {
        method: "PATCH",
        json: { effectiveFrom: value },
      });
      setSaved(true);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "保存失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="border-line mt-4 border-t pt-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="page-effective-from">
            生效日期
          </label>
          <input
            id="page-effective-from"
            type="date"
            className={`${inputClass} w-44`}
            value={value}
            max={expireOn}
            onChange={(event) => {
              setValue(event.target.value);
              setSaved(false);
            }}
          />
        </div>
        <button
          type="button"
          onClick={save}
          disabled={submitting || !value || value === effectiveFrom}
          className={primaryButtonClass}
        >
          {submitting ? "保存中…" : "保存生效日期"}
        </button>
        {saved ? <span className="text-muted text-xs">已保存</span> : null}
      </div>

      <p className="text-muted/80 mt-2 text-[11px] leading-6">
        设成未来的日期，网页状态仍显示「已发布」，但客户打开链接会看到「还没开启 + 开启日期」，
        到当天 0 点自动开放。生效日期必须早于到期日 {expireOn}。
      </p>

      {error ? <p className="mt-1 text-[11px] text-[#9b3b3b]">{error}</p> : null}
    </div>
  );
}
