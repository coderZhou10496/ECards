"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import { PACKAGE_DAYS } from "@/lib/constants";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import type { PageDetail } from "@/types/api";

export type OrderOption = {
  id: string;
  orderNo: string;
  customerId: string;
  customerName: string;
  hasPage: boolean;
  status: string;
};

export function PageCreateForm({
  orders,
  defaultOrderId,
}: {
  orders: OrderOption[];
  defaultOrderId?: string;
}) {
  const router = useRouter();
  const available = useMemo(() => orders.filter((order) => !order.hasPage), [orders]);

  const [orderId, setOrderId] = useState(() => {
    if (defaultOrderId && available.some((order) => order.id === defaultOrderId)) {
      return defaultOrderId;
    }
    return available[0]?.id ?? "";
  });
  const [title, setTitle] = useState("");
  const [partnerA, setPartnerA] = useState("");
  const [partnerB, setPartnerB] = useState("");
  const [startDate, setStartDate] = useState("");
  const [validityMode, setValidityMode] = useState<"package" | "custom">("package");
  const [packageDays, setPackageDays] = useState(String(PACKAGE_DAYS[0]));
  const [expireAt, setExpireAt] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedOrder = available.find((order) => order.id === orderId);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!orderId) {
      setError("请先选择订单");
      return;
    }

    setSubmitting(true);
    setError(null);
    setErrors({});

    try {
      const data = await apiRequest<{ page: PageDetail }>("/api/admin/pages", {
        method: "POST",
        json: {
          orderId,
          title: title || `致 ${selectedOrder?.customerName ?? "客户"} 的纪念页`,
          templateCode: "love-v1",
          partnerA,
          partnerB,
          startDate,
          ...(validityMode === "package" ? { packageDays: Number(packageDays) } : { expireAt }),
          ...(effectiveFrom ? { effectiveFrom } : {}),
        },
      });

      router.push(`/admin/pages/${data.page.id}`);
      router.refresh();
    } catch (cause) {
      if (cause instanceof ApiError) {
        setError(cause.message);
        setErrors(fieldErrors(cause));
      } else {
        setError("创建失败，请稍后重试");
      }
      setSubmitting(false);
    }
  }

  if (available.length === 0) {
    return (
      <p className="text-muted rounded-xl bg-[#fdf6e8] px-4 py-3 text-xs leading-6 text-[#7a5b1f]">
        没有可创建网页的订单：订单必须存在、未取消，且尚未创建网页（一个订单只能生成一个网页）。
        请先到「订单」中新建订单。
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label className={labelClass} htmlFor="page-order">
            关联订单 <span className="text-rose-deep">*</span>
          </label>
          <select
            id="page-order"
            className={inputClass}
            value={orderId}
            onChange={(event) => setOrderId(event.target.value)}
            required
          >
            {available.map((order) => (
              <option key={order.id} value={order.id}>
                {order.orderNo} · {order.customerName}
                {order.status === "CANCELLED" ? "（已取消）" : ""}
              </option>
            ))}
          </select>
          <p className="text-muted/80 text-[11px]">
            客户、模板与到期时间会跟随订单保存，后续可在网页详情中调整配置。
          </p>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className={labelClass} htmlFor="page-title">
            网页标题 <span className="text-rose-deep">*</span>
          </label>
          <input
            id="page-title"
            className={inputClass}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            placeholder={`致 ${selectedOrder?.customerName ?? "客户"} 的纪念页`}
          />
          {errors.title ? <p className="text-[11px] text-[#9b3b3b]">{errors.title}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="page-partner-a">
            称呼一 <span className="text-rose-deep">*</span>
          </label>
          <input
            id="page-partner-a"
            className={inputClass}
            value={partnerA}
            onChange={(event) => setPartnerA(event.target.value)}
            maxLength={20}
            placeholder="如：小鹿"
            required
          />
          {errors.partnerA ? <p className="text-[11px] text-[#9b3b3b]">{errors.partnerA}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="page-partner-b">
            称呼二 <span className="text-rose-deep">*</span>
          </label>
          <input
            id="page-partner-b"
            className={inputClass}
            value={partnerB}
            onChange={(event) => setPartnerB(event.target.value)}
            maxLength={20}
            placeholder="如：阿屿"
            required
          />
          {errors.partnerB ? <p className="text-[11px] text-[#9b3b3b]">{errors.partnerB}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="page-start-date">
            恋爱起始日 <span className="text-rose-deep">*</span>
          </label>
          <input
            id="page-start-date"
            type="date"
            className={inputClass}
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            required
          />
          {errors.startDate ? (
            <p className="text-[11px] text-[#9b3b3b]">{errors.startDate}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <span className={labelClass}>有效期</span>
          <div className="flex items-center gap-2">
            <select
              className={inputClass}
              value={validityMode === "package" ? packageDays : "custom"}
              onChange={(event) => {
                if (event.target.value === "custom") {
                  setValidityMode("custom");
                } else {
                  setValidityMode("package");
                  setPackageDays(event.target.value);
                }
              }}
            >
              {PACKAGE_DAYS.map((days) => (
                <option key={days} value={days}>
                  {days} 天
                </option>
              ))}
              <option value="custom">自定义到期日</option>
            </select>

            {validityMode === "custom" ? (
              <input
                type="date"
                className={inputClass}
                value={expireAt}
                onChange={(event) => setExpireAt(event.target.value)}
                aria-label="自定义到期日"
                required
              />
            ) : null}
          </div>
          {errors.packageDays ? (
            <p className="text-[11px] text-[#9b3b3b]">{errors.packageDays}</p>
          ) : null}
          {errors.expireAt ? <p className="text-[11px] text-[#9b3b3b]">{errors.expireAt}</p> : null}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className={labelClass} htmlFor="page-effective-from">
            生效日期（可选）
          </label>
          <input
            id="page-effective-from"
            type="date"
            className={`${inputClass} sm:w-52`}
            value={effectiveFrom}
            max={expireAt || undefined}
            onChange={(event) => setEffectiveFrom(event.target.value)}
          />
          <p className="text-muted/80 text-[11px] leading-6">
            留空 = 发布后立即开启；填未来日期（如明天），发布后客户会先看到「还没开启 + 开启日期」，
            到当天 0 点自动开放。
          </p>
          {errors.effectiveFrom ? (
            <p className="text-[11px] text-[#9b3b3b]">{errors.effectiveFrom}</p>
          ) : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-[#fdf0f0] px-3 py-2 text-xs text-[#9b3b3b]">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <button type="submit" className={primaryButtonClass} disabled={submitting}>
          {submitting ? "创建中…" : "创建网页草稿"}
        </button>
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={() => router.back()}
          disabled={submitting}
        >
          取消
        </button>
      </div>
    </form>
  );
}
