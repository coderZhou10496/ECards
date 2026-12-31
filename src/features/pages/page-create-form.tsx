"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import { Toast } from "@/components/ui/toast";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/components/ui/styles";
import { anniversaryTargetLabel, type AnniversaryTarget } from "@/lib/anniversary-target";

export type OrderOption = {
  id: string;
  orderNo: string;
  customerId: string;
  customerName: string;
  hasPage: boolean;
  status: string;
  /** 订单选定的网页模板；历史订单可为空 */
  templateCode: string | null;
  templateName: string;
  templateTheme: string | null;
  templateSupportsPageCreation: boolean;
  anniversaryTarget: AnniversaryTarget | null;
  materialSubmitted: boolean;
  materialSubmittedAt: string | null;
  suggestedTitle: string;
  materialPreview: {
    senderName: string;
    recipientName: string;
    importantDate: string | null;
    firstMeetingDate: string | null;
    photoCount: number;
  } | null;
};

export function PageCreateForm({
  orders,
  defaultOrderId,
}: {
  orders: OrderOption[];
  defaultOrderId?: string;
}) {
  const router = useRouter();
  const withoutPage = useMemo(() => orders.filter((order) => !order.hasPage), [orders]);
  const usable = useMemo(
    () => withoutPage.filter((order) => order.templateSupportsPageCreation && order.materialSubmitted),
    [withoutPage],
  );

  const initialOrder = useMemo(() => {
    if (defaultOrderId) {
      const matched = usable.find((order) => order.id === defaultOrderId);
      if (matched) return matched;
    }
    return usable[0] ?? null;
  }, [defaultOrderId, usable]);

  const [selectedId, setSelectedId] = useState(initialOrder?.id ?? "");
  const selected = usable.find((order) => order.id === selectedId) ?? null;
  const [title, setTitle] = useState(initialOrder?.suggestedTitle ?? "");
  const [packageDays, setPackageDays] = useState("365");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSelect(order: OrderOption) {
    setSelectedId(order.id);
    setTitle(order.suggestedTitle);
    setErrors({});
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || submitting) return;
    setErrors({});

    const days = Number(packageDays);
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      setErrors({ packageDays: "请输入 1–3650 之间的整数天数" });
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest<{ page: { id: string } }>("/api/admin/pages", {
        method: "POST",
        json: {
          orderId: selected.id,
          templateCode: selected.templateCode,
          title: title.trim(),
          packageDays: days,
        },
      });
      setToast({ type: "ok", text: "网页已根据客户资料自动生成，正在进入配置编辑器" });
      router.push(`/admin/pages/${data.page.id}`);
    } catch (error) {
      if (error instanceof ApiError) {
        const details = fieldErrors(error.details);
        if (Object.keys(details).length > 0) setErrors(details);
        setToast({ type: "error", text: details.title ?? details.orderId ?? error.message });
      } else {
        setToast({ type: "error", text: "创建网页失败，请稍后重试" });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (withoutPage.length === 0) {
    return (
      <p className="text-muted rounded-xl bg-[#fdf6e8] px-4 py-3 text-xs leading-6 text-[#7a5b1f]">
        没有可创建网页的订单：订单必须存在、未取消，且尚未创建网页（一个订单只能生成一个网页）。
        请先到「订单」中新建订单，并把资料收集链接发给客户。
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Toast toast={toast} />

      <div className="space-y-3">
        <div>
          <h2 className="text-ink text-sm font-medium">选择订单</h2>
          <p className="text-muted mt-1 text-xs leading-6">
            网页会自动使用订单已选择的模板，并用客户提交的资料生成配置与图片排版。未收到客户资料的订单暂时不能生成。
          </p>
        </div>

        <div className="space-y-2.5">
          {withoutPage.map((order) => {
            const disabled = !order.templateSupportsPageCreation || !order.materialSubmitted;
            const active = selectedId === order.id;
            return (
              <label
                key={order.id}
                className={`block rounded-xl border p-4 transition-colors ${
                  disabled
                    ? "border-line cursor-not-allowed bg-[#faf7f2] opacity-70"
                    : active
                      ? "border-rose-deep bg-[#fff8f4] cursor-pointer"
                      : "border-line hover:border-rose-deep/60 cursor-pointer bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="orderId"
                    value={order.id}
                    checked={active}
                    disabled={disabled || submitting}
                    onChange={() => handleSelect(order)}
                    className="accent-[#9b3b3b] mt-1"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-ink text-sm font-medium">订单 {order.orderNo}</span>
                      <span className="text-rose-deep rounded-full bg-[#fbeee8] px-2 py-0.5 text-[10px]">
                        {order.templateName}
                      </span>
                      <span className="text-muted text-[11px]">客户：{order.customerName}</span>
                      {order.anniversaryTarget ? (
                        <span className="rounded-full bg-[#f4eee2] px-2 py-0.5 text-[10px] text-[#7a5b1f]">
                          {anniversaryTargetLabel(order.anniversaryTarget)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-muted mt-2 text-xs leading-5">
                      {!order.templateCode
                        ? "订单尚未选择网页模板，请先到订单详情补选模板。"
                        : !order.templateSupportsPageCreation
                          ? "该模板暂不支持在后台创建网页。"
                          : !order.materialSubmitted
                            ? "客户尚未提交资料：请先复制资料收集链接发给客户，提交后再来创建网页。"
                            : order.materialPreview
                              ? `已收到客户资料：${order.materialPreview.senderName} & ${order.materialPreview.recipientName}${order.materialPreview.importantDate ? ` · 纪念日 ${order.materialPreview.importantDate}` : ""}${order.materialPreview.firstMeetingDate ? ` · 初次相遇 ${order.materialPreview.firstMeetingDate}` : ""} · ${order.materialPreview.photoCount} 张照片`
                              : `已收到客户资料${order.materialPreview ? "" : "（资料缺少姓名信息，生成前请核对）"}`}
                    </p>
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {selected ? (
        <div className="border-line space-y-4 rounded-xl border bg-white p-4">
          <div className="flex items-center gap-2">
            <Sparkles aria-hidden className="text-rose-deep h-4 w-4" />
            <h2 className="text-ink text-sm font-medium">生成设置</h2>
          </div>

          <div>
            <label htmlFor="page-title" className={labelClass}>
              网页标题
            </label>
            <input
              id="page-title"
              className={`${inputClass} mt-1.5`}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              disabled={submitting}
              placeholder="例如：林屿 & 苏念 的专属网页"
            />
            {errors.title ? (
              <p className="text-rose-deep mt-1 text-xs">{errors.title}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="page-package-days" className={labelClass}>
              有效期天数
            </label>
            <input
              id="page-package-days"
              type="number"
              min={1}
              max={3650}
              className={`${inputClass} mt-1.5`}
              value={packageDays}
              onChange={(event) => setPackageDays(event.target.value)}
              disabled={submitting}
            />
            <p className="text-muted mt-1 text-[11px] leading-5">
              从创建时间起计算到期时间，创建后也可以在网页详情里调整生效日期和到期日。
            </p>
            {errors.packageDays ? (
              <p className="text-rose-deep mt-1 text-xs">{errors.packageDays}</p>
            ) : null}
          </div>

          <div className="rounded-xl bg-[#fdf6e8] px-3 py-2.5 text-[11px] leading-6 text-[#7a5b1f]">
            将自动使用「{selected.templateName}」生成：客户姓名、日期、故事、告白文案、时间轴和照片排版会写入页面配置；
            生成后仍可在详情页修改文案，或点击「重新从客户资料生成」覆盖为最新资料。
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`${primaryButtonClass} inline-flex w-full items-center justify-center gap-1.5 sm:w-auto`}
          >
            {submitting ? (
              <>
                <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                正在生成网页…
              </>
            ) : (
              "自动生成网页"
            )}
          </button>
        </div>
      ) : (
        <p className="text-muted rounded-xl bg-[#fdf6e8] px-4 py-3 text-xs leading-6 text-[#7a5b1f]">
          当前没有「已选模板且客户已提交资料」的订单。请先让订单的客户填写资料收集链接，再回来创建网页。
        </p>
      )}
    </form>
  );
}
