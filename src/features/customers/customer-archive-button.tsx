"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api-client";
import { secondaryButtonClass } from "@/components/ui/styles";

/**
 * 停用 / 恢复客户。
 * 停用只改 archivedAt：列表默认隐藏、不能再建订单，订单与网页全部保留，可随时恢复。
 */
export function CustomerArchiveButton({
  customerId,
  archived,
}: {
  customerId: string;
  archived: boolean;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      await apiRequest(`/api/admin/customers/${customerId}/archive`, {
        method: "POST",
        json: { archived: !archived },
      });
      setConfirming(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "操作失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  if (!confirming) {
    return (
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setConfirming(true)} className={secondaryButtonClass}>
          {archived ? "恢复客户" : "停用客户"}
        </button>
        {error ? <span className="text-danger text-xs">{error}</span> : null}
      </div>
    );
  }

  return (
    <div className="border-line bg-paper-deep/40 w-full space-y-2 rounded-xl border p-3 sm:w-auto">
      <p className="text-ink-soft text-xs leading-6">
        {archived
          ? "恢复后客户会重新出现在列表和新建订单的下拉里。"
          : "停用后客户会从列表与新建订单的下拉里隐藏，已生成的订单、网页与客户链接都不受影响，可随时恢复。"}
      </p>

      {error ? <p className="text-danger text-xs">{error}</p> : null}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={submitting}
          className={secondaryButtonClass}
        >
          {submitting ? "处理中…" : archived ? "确认恢复" : "确认停用"}
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirming(false);
            setError(null);
          }}
          disabled={submitting}
          className={secondaryButtonClass}
        >
          取消
        </button>
      </div>
    </div>
  );
}
