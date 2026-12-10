"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api-client";
import { dangerButtonClass, secondaryButtonClass } from "@/components/ui/styles";

/**
 * 删除客户（二次确认）。
 * 服务端会拒绝「已有订单或网页」的客户，前端只负责把原因原样显示出来。
 */
export function CustomerDeleteButton({
  customerId,
  name,
  orderCount,
}: {
  customerId: string;
  name: string;
  orderCount: number;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      await apiRequest(`/api/admin/customers/${customerId}`, { method: "DELETE" });
      router.replace("/admin/customers");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "删除失败，请稍后重试");
      setSubmitting(false);
    }
  }

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={secondaryButtonClass}>
        删除客户
      </button>
    );
  }

  return (
    <div className="border-line bg-paper-deep/40 w-full space-y-2 rounded-xl border p-3 sm:w-auto">
      <p className="text-ink-soft text-xs leading-6">
        确认删除客户「{name}」？
        {orderCount > 0
          ? "该客户已有订单，删除会被拒绝；如需停用请保留档案。"
          : "删除后不再出现在列表与下拉选项中，历史操作日志仍可追溯。"}
      </p>

      {error ? <p className="text-danger text-xs">{error}</p> : null}

      <div className="flex gap-2">
        <button type="button" onClick={remove} disabled={submitting} className={dangerButtonClass}>
          {submitting ? "删除中…" : "确认删除"}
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
