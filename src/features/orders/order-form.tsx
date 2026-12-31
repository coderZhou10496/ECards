"use client";

import { useRef, useState } from "react";
import { randomUuid } from "@/lib/uuid";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import { parseYuanToCents } from "@/lib/money";
import { getMaterialFormDefinition } from "@/lib/material-forms";
import { getWebTemplateGroups, getWebTemplateOption } from "@/lib/web-templates";
import {
  DEFAULT_ANNIVERSARY_TARGET,
  isValidAnniversaryTarget,
  type AnniversaryTarget,
} from "@/lib/anniversary-target";
import { AnniversaryTargetField } from "@/features/orders/anniversary-target-field";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import type { OrderListItem } from "@/types/api";

type CustomerOption = { id: string; name: string };

export function OrderForm({
  customers,
  defaultCustomerId,
}: {
  customers: CustomerOption[];
  defaultCustomerId?: string;
}) {
  const router = useRouter();
  const idempotencyKey = useRef<string>(randomUuid());

  const [customerId, setCustomerId] = useState(defaultCustomerId ?? customers[0]?.id ?? "");
  const [templateCode, setTemplateCode] = useState("");
  const [anniversaryTarget, setAnniversaryTarget] = useState<AnniversaryTarget>({
    ...DEFAULT_ANNIVERSARY_TARGET,
  });
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const templateGroups = getWebTemplateGroups();
  const selectedTemplate = getWebTemplateOption(templateCode);
  const isLoveTemplate = selectedTemplate?.formKey === "LOVE";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const amountCents = parseYuanToCents(amount);
    if (amountCents === null) {
      setError("请填写正确的金额，最多两位小数");
      return;
    }
    if (!customerId) {
      setError("请选择客户");
      return;
    }
    if (!templateCode) {
      setErrors({ templateCode: "请选择网页模板" });
      setError("请选择网页模板，不同主题需要客户填写的资料不同。");
      return;
    }
    if (
      isLoveTemplate &&
      !isValidAnniversaryTarget(anniversaryTarget.unit, anniversaryTarget.value)
    ) {
      setErrors({ anniversaryValue: "请填写 1–36500 之间的整数天数" });
      setError("请填写正确的纪念日天数");
      return;
    }

    setSubmitting(true);
    setError(null);
    setErrors({});

    try {
      const data = await apiRequest<{ order: OrderListItem }>("/api/admin/orders", {
        method: "POST",
        headers: { "idempotency-key": idempotencyKey.current },
        json: {
          customerId,
          templateCode,
          ...(isLoveTemplate
            ? {
                anniversaryUnit: anniversaryTarget.unit,
                anniversaryValue: anniversaryTarget.value,
              }
            : {}),
          title,
          amountCents,
          note,
        },
      });

      router.push(`/admin/orders/${data.order.id}`);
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="order-customer">
            客户 <span className="text-rose-deep">*</span>
          </label>
          <select
            id="order-customer"
            className={inputClass}
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
            required
          >
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
          {errors.customerId ? (
            <p className="text-[11px] text-[#9b3b3b]">{errors.customerId}</p>
          ) : null}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className={labelClass} htmlFor="order-template">
            网页模板 <span className="text-rose-deep">*</span>
          </label>
          <select
            id="order-template"
            className={inputClass}
            value={templateCode}
            onChange={(event) => {
              setTemplateCode(event.target.value);
              setErrors((prev) => {
                if (!prev.templateCode && !prev.anniversaryValue) return prev;
                const next = { ...prev };
                delete next.templateCode;
                delete next.anniversaryValue;
                return next;
              });
            }}
            required
          >
            <option value="">请选择网页模板（按主题决定客户资料表）</option>
            {templateGroups.map((group) => (
              <optgroup key={group.theme} label={group.themeLabel}>
                {group.options.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {selectedTemplate ? (
            <p className="text-muted/90 text-[11px] leading-5">
              {selectedTemplate.description}
              <br />
              客户资料表：{getMaterialFormDefinition(selectedTemplate.formKey).title}
              {selectedTemplate.supportsPageCreation
                ? ""
                : "（该模板网页配置编辑器暂未接入后台，订单可先按此主题收集资料）"}
            </p>
          ) : (
            <p className="text-muted/80 text-[11px] leading-5">
              恋爱纪念日与恋爱表白需要的客户资料不同；订单选定模板后，生成资料链接时会自动使用对应主题的资料表。
            </p>
          )}
          {errors.templateCode ? (
            <p className="text-[11px] text-[#9b3b3b]">{errors.templateCode}</p>
          ) : null}
        </div>

        {isLoveTemplate ? (
          <AnniversaryTargetField
            value={anniversaryTarget}
            onChange={(next) => {
              setAnniversaryTarget(next);
              setErrors((prev) => {
                if (!prev.anniversaryValue) return prev;
                const { anniversaryValue: _removed, ...rest } = prev;
                return rest;
              });
            }}
            disabled={submitting}
            idPrefix="order-anniversary"
            error={errors.anniversaryValue}
          />
        ) : null}

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="order-title">
            订单标题
          </label>
          <input
            id="order-title"
            className={inputClass}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="如：恋爱三周年纪念页"
            maxLength={120}
          />
        </div>

        <div className="space-y-1.5">
          <label className={labelClass} htmlFor="order-amount">
            金额（元） <span className="text-rose-deep">*</span>
          </label>
          <input
            id="order-amount"
            className={inputClass}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="如：299.00"
            inputMode="decimal"
            required
          />
          <p className="text-muted/80 text-[11px]">后台手工录入，保存时转为整数分</p>
          {errors.amountCents ? (
            <p className="text-[11px] text-[#9b3b3b]">{errors.amountCents}</p>
          ) : null}
        </div>


        <div className="space-y-1.5 sm:col-span-2">
          <label className={labelClass} htmlFor="order-note">
            备注
          </label>
          <textarea
            id="order-note"
            className={inputClass}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="素材要求、约定交付时间等（仅后台可见）"
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-[#fdf0f0] px-3 py-2 text-xs text-[#9b3b3b]">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <button type="submit" className={primaryButtonClass} disabled={submitting}>
          {submitting ? "创建中…" : "创建订单"}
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
