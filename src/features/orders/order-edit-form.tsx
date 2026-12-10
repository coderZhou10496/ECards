"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import { centsToYuan, parseYuanToCents } from "@/lib/money";
import { PACKAGE_DAYS } from "@/lib/constants";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import type { OrderListItem } from "@/types/api";

export function OrderEditForm({ order }: { order: OrderDetailLike }) {
  const router = useRouter();
  const [title, setTitle] = useState(order.title ?? "");
  const [amount, setAmount] = useState(centsToYuan(order.amountCents));
  const [packageDays, setPackageDays] = useState(
    order.packageDays ? String(order.packageDays) : "",
  );
  const [note, setNote] = useState(order.note ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const editable = order.status !== "CANCELLED";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting || !editable) return;

    const amountCents = parseYuanToCents(amount);
    if (amountCents === null) {
      setMessage({ type: "error", text: "请填写正确的金额，最多两位小数" });
      return;
    }

    setSubmitting(true);
    setMessage(null);
    setErrors({});

    try {
      const data = await apiRequest<{ order: OrderListItem }>(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        json: {
          title,
          amountCents,
          packageDays: packageDays ? Number(packageDays) : null,
          note,
        },
      });
      setMessage({ type: "ok", text: `已保存（订单 ${data.order.orderNo}）` });
      router.refresh();
    } catch (cause) {
      if (cause instanceof ApiError) {
        setMessage({ type: "error", text: cause.message });
        setErrors(fieldErrors(cause));
      } else {
        setMessage({ type: "error", text: "保存失败，请稍后重试" });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="edit-title">
            订单标题
          </label>
          <input
            id="edit-title"
            className={inputClass}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            disabled={!editable}
          />
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="edit-amount">
            金额（元）
          </label>
          <input
            id="edit-amount"
            className={inputClass}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            disabled={!editable}
          />
          {errors.amountCents ? (
            <p className="text-[11px] text-[#9b3b3b]">{errors.amountCents}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="edit-package">
            套餐天数（参考）
          </label>
          <select
            id="edit-package"
            className={inputClass}
            value={packageDays}
            onChange={(event) => setPackageDays(event.target.value)}
            disabled={!editable}
          >
            <option value="">不限 / 待定</option>
            {PACKAGE_DAYS.map((days) => (
              <option key={days} value={days}>
                {days} 天
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className={labelClass} htmlFor="edit-note">
            备注
          </label>
          <textarea
            id="edit-note"
            className={inputClass}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            maxLength={2000}
            disabled={!editable}
          />
        </div>
      </div>

      {message ? (
        <p
          role={message.type === "error" ? "alert" : "status"}
          className={
            message.type === "error"
              ? "rounded-xl bg-[#fdf0f0] px-3 py-2 text-xs text-[#9b3b3b]"
              : "rounded-xl bg-[#e9f5ec] px-3 py-2 text-xs text-[#2f6b3c]"
          }
        >
          {message.text}
        </p>
      ) : null}

      {editable ? (
        <button type="submit" className={primaryButtonClass} disabled={submitting}>
          {submitting ? "保存中…" : "保存修改"}
        </button>
      ) : (
        <p className="text-muted text-xs">订单已取消，不可再修改。</p>
      )}
    </form>
  );
}

type OrderDetailLike = {
  id: string;
  status: string;
  title: string | null;
  amountCents: number;
  packageDays: number | null;
  note: string | null;
};
