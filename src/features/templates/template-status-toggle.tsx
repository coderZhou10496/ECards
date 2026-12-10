"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api-client";
import { dangerButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import type { TemplateDto } from "@/types/api";

/** 模板启停：负责人专属的高风险操作，需要二次确认 */
export function TemplateStatusToggle({ template }: { template: TemplateDto }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextStatus = template.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

  async function toggle() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      await apiRequest(`/api/admin/templates/${template.id}/status`, {
        method: "PATCH",
        json: { status: nextStatus },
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
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={nextStatus === "INACTIVE" ? dangerButtonClass : secondaryButtonClass}
        >
          {nextStatus === "INACTIVE" ? "停用模板" : "启用模板"}
        </button>
        {error ? <p className="text-[11px] text-[#9b3b3b]">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="border-line rounded-xl border bg-[#fdfbf9] p-3">
      <p className="text-ink text-xs leading-6">
        确认{nextStatus === "INACTIVE" ? "停用" : "启用"}「{template.name}」？
        {nextStatus === "INACTIVE"
          ? "停用后不能再基于该模板新建网页，已创建的网页不受影响。"
          : "启用后可用于新建网页。"}
      </p>
      {error ? <p className="mt-1 text-[11px] text-[#9b3b3b]">{error}</p> : null}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          disabled={submitting}
          className={nextStatus === "INACTIVE" ? dangerButtonClass : secondaryButtonClass}
        >
          {submitting ? "处理中…" : "确认"}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className={secondaryButtonClass}
          disabled={submitting}
        >
          取消
        </button>
      </div>
    </div>
  );
}
