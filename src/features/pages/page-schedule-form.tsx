"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api-client";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui/styles";

/**
 * 生效日期 / 到期日调整：
 * - 生效日期：留空/今天 = 立即开启，未来日期 = 到当天 0 点才对外开启
 * - 到期日：当天 23:59:59 失效；已到期的网页把到期日改到未来后即可重新发布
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
  /** 当前到期日 YYYY-MM-DD */
  expireOn: string;
}) {
  const router = useRouter();
  const [effValue, setEffValue] = useState(effectiveFrom);
  const [expValue, setExpValue] = useState(expireOn);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const changed = effValue !== effectiveFrom || expValue !== expireOn;

  async function save() {
    if (submitting || !changed) return;
    if (!effValue || !expValue) {
      setError("请填写生效日期和到期日期");
      return;
    }
    if (effValue >= expValue) {
      setError("生效日期必须早于到期日期");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSaved(false);

    try {
      await apiRequest(`/api/admin/pages/${pageId}`, {
        method: "PATCH",
        json: {
          ...(effValue !== effectiveFrom ? { effectiveFrom: effValue } : {}),
          ...(expValue !== expireOn ? { expireAt: expValue } : {}),
        },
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
            value={effValue}
            max={expValue || undefined}
            onChange={(event) => {
              setEffValue(event.target.value);
              setSaved(false);
            }}
          />
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="page-expire-on">
            到期日期
          </label>
          <input
            id="page-expire-on"
            type="date"
            className={`${inputClass} w-44`}
            value={expValue}
            min={effValue || undefined}
            onChange={(event) => {
              setExpValue(event.target.value);
              setSaved(false);
            }}
          />
        </div>

        <button
          type="button"
          onClick={save}
          disabled={submitting || !changed}
          className={primaryButtonClass}
        >
          {submitting ? "保存中…" : "保存日期"}
        </button>
        {saved ? <span className="text-muted text-xs">已保存</span> : null}
      </div>

      <p className="text-muted/80 mt-2 text-[11px] leading-6">
        生效日期设成未来的日期，客户打开链接会看到「还没开启 + 开启日期」，到当天 0 点自动开放；
        到期日期当天 23:59:59 后链接失效。已到期的网页把到期日期改到未来后，即可重新点「发布」。
      </p>

      {error ? <p className="mt-1 text-[11px] text-[#9b3b3b]">{error}</p> : null}
    </div>
  );
}