"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import type { CustomerDto } from "@/types/api";

type Props = {
  mode: "create" | "edit";
  customer?: CustomerDto;
  onDone?: () => void;
};

export function CustomerForm({ mode, customer, onDone }: Props) {
  const router = useRouter();
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [wechat, setWechat] = useState(customer?.wechat ?? "");
  const [note, setNote] = useState(customer?.note ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setErrors({});
    setSuccess(null);

    const payload = { name, phone, wechat, note };

    try {
      const data = await apiRequest<{ customer: CustomerDto }>(
        mode === "create" ? "/api/admin/customers" : `/api/admin/customers/${customer?.id}`,
        { method: mode === "create" ? "POST" : "PATCH", json: payload },
      );

      if (mode === "create") {
        router.push(`/admin/customers/${data.customer.id}`);
        router.refresh();
        return;
      }

      setSuccess("客户资料已保存");
      router.refresh();
      onDone?.();
    } catch (cause) {
      if (cause instanceof ApiError) {
        setError(cause.message);
        setErrors(fieldErrors(cause));
      } else {
        setError("操作失败，请稍后重试");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="customer-name">
            客户称呼 <span className="text-rose-deep">*</span>
          </label>
          <input
            id="customer-name"
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="如：林先生 / 小鹿"
            maxLength={64}
            required
          />
          {errors.name ? <p className="text-[11px] text-[#9b3b3b]">{errors.name}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="customer-phone">
            手机号
          </label>
          <input
            id="customer-phone"
            className={inputClass}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="选填，用于联系"
            inputMode="tel"
            maxLength={11}
          />
          {errors.phone ? <p className="text-[11px] text-[#9b3b3b]">{errors.phone}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="customer-wechat">
            微信号
          </label>
          <input
            id="customer-wechat"
            className={inputClass}
            value={wechat}
            onChange={(event) => setWechat(event.target.value)}
            placeholder="选填"
            maxLength={64}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className={labelClass} htmlFor="customer-note">
            备注
          </label>
          <textarea
            id="customer-note"
            className={inputClass}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="纪念日、偏好、交付要求等（仅后台可见）"
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-[#fdf0f0] px-3 py-2 text-xs text-[#9b3b3b]">
          {error}
        </p>
      ) : null}

      {success ? (
        <p role="status" className="rounded-xl bg-[#e9f5ec] px-3 py-2 text-xs text-[#2f6b3c]">
          {success}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <button type="submit" className={primaryButtonClass} disabled={submitting}>
          {submitting ? "保存中…" : mode === "create" ? "创建客户" : "保存修改"}
        </button>
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={() => (onDone ? onDone() : router.back())}
          disabled={submitting}
        >
          取消
        </button>
      </div>
    </form>
  );
}
