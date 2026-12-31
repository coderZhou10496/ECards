"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import { centsToYuan, parseYuanToCents } from "@/lib/money";
import { getMaterialFormDefinition } from "@/lib/material-forms";
import { getWebTemplateGroups, getWebTemplateOption } from "@/lib/web-templates";
import {
  DEFAULT_ANNIVERSARY_TARGET,
  isValidAnniversaryTarget,
  type AnniversaryTarget,
} from "@/lib/anniversary-target";
import { AnniversaryTargetField } from "@/features/orders/anniversary-target-field";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import type { OrderListItem } from "@/types/api";

export function OrderEditForm({
  order,
  materialSubmitted = false,
  materialFormKey = null,
}: {
  order: OrderDetailLike;
  /** 客户是否已提交资料：已提交时禁止跨主题更换模板，同主题换风格仍允许 */
  materialSubmitted?: boolean;
  /** 已有资料收集链接固化的表单类型（历史订单补选模板时用于判断同主题） */
  materialFormKey?: "LOVE" | "PROPOSAL" | null;
}) {
  const router = useRouter();
  const [templateCode, setTemplateCode] = useState(order.templateCode ?? "");
  const [anniversaryTarget, setAnniversaryTarget] = useState<AnniversaryTarget>(
    order.anniversaryTarget ?? { ...DEFAULT_ANNIVERSARY_TARGET },
  );
  const [title, setTitle] = useState(order.title ?? "");
  const [amount, setAmount] = useState(centsToYuan(order.amountCents));
  const [note, setNote] = useState(order.note ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const editable = order.status !== "CANCELLED";
  const templateGroups = getWebTemplateGroups();
  const currentTemplate = getWebTemplateOption(order.templateCode);
  const selectedTemplate = getWebTemplateOption(templateCode);
  const isLoveTemplate = selectedTemplate?.formKey === "LOVE";
  const currentFormKey = currentTemplate?.formKey ?? materialFormKey;
  const crossesTheme = Boolean(
    materialSubmitted &&
      selectedTemplate &&
      currentFormKey !== null &&
      currentFormKey !== selectedTemplate.formKey,
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting || !editable) return;

    if (!templateCode) {
      setMessage({ type: "error", text: "请选择网页模板" });
      return;
    }
    if (crossesTheme) {
      setMessage({
        type: "error",
        text: "客户已提交当前主题的资料，暂不能更换主题模板；同主题内可以更换风格，或请新建订单重新收集资料。",
      });
      return;
    }
    if (isLoveTemplate && !isValidAnniversaryTarget(anniversaryTarget.unit, anniversaryTarget.value)) {
      setMessage({ type: "error", text: "请填写 1–36500 之间的整数天数" });
      return;
    }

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


        <div className="space-y-1.5 sm:col-span-2">
          <label className={labelClass} htmlFor="edit-template">
            网页模板
          </label>
          <select
            id="edit-template"
            className={inputClass}
            value={templateCode}
            onChange={(event) => setTemplateCode(event.target.value)}
            disabled={!editable}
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
              客户资料表：{getMaterialFormDefinition(selectedTemplate.formKey).title}
              {crossesTheme
                ? " · 客户已提交资料，不能跨主题更换；请保持原主题，或新建订单重新收集。"
                : materialSubmitted
                  ? " · 客户已提交资料，可同主题内更换风格，资料表单保持不变。"
                  : " · 客户尚未提交资料，更换主题时会同步切换资料表。"}
            </p>
          ) : (
            <p className="text-muted/80 text-[11px] leading-5">
              {order.templateCode
                ? "当前模板不在可选目录中，请重新选择。"
                : "该订单还没有选择网页模板；请先选择模板，才能生成对应主题的资料收集链接。"}
            </p>
          )}
          {errors.templateCode ? (
            <p className="text-[11px] text-[#9b3b3b]">{errors.templateCode}</p>
          ) : null}
        </div>

        {isLoveTemplate ? (
          <AnniversaryTargetField
            value={anniversaryTarget}
            onChange={setAnniversaryTarget}
            disabled={!editable || submitting}
            idPrefix="edit-anniversary"
            error={errors.anniversaryValue}
          />
        ) : null}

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
  note: string | null;
  templateCode: string | null;
  anniversaryTarget?: AnniversaryTarget | null;
};
