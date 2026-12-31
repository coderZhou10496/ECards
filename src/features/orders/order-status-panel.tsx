"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api-client";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { Loader2, Trash2 } from "lucide-react";
import {
  dangerButtonClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import { StatusBadge } from "@/components/ui/status-badge";
import type { OrderStatusKey } from "@/types/api";

/**
 * 订单状态流转面板。
 * 可选状态由服务端下发（已经过状态机计算），这里只负责二次确认与提交；
 * 真正的合法性校验仍在服务端，前端无法通过改请求绕过。
 */
export function OrderStatusPanel({
  orderId,
  current,
  nextStatuses,
}: {
  orderId: string;
  current: OrderStatusKey;
  nextStatuses: OrderStatusKey[];
}) {
  const router = useRouter();
  const [target, setTarget] = useState<OrderStatusKey | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiRequest(`/api/admin/orders/${orderId}`, { method: "DELETE" });
      router.replace("/admin/orders");
      router.refresh();
    } catch (cause) {
      setDeleteError(cause instanceof ApiError ? cause.message : "删除失败，请稍后重试");
      setDeleting(false);
    }
  }

  async function confirmTransition() {
    if (!target || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      await apiRequest(`/api/admin/orders/${orderId}/transition`, {
        method: "POST",
        json: { to: target, note: note.trim() || undefined },
      });
      setTarget(null);
      setNote("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "操作失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-muted text-xs">当前状态</span>
        <StatusBadge kind="order" status={current} />
      </div>

      <p className="text-muted text-[11px] leading-5">
        客户提交资料后会自动进入「制作中」，网页发布后会自动进入「待交付」；其余状态可在这里手动流转。
      </p>

      {nextStatuses.length === 0 ? (
        <p className="text-muted text-xs">该订单已进入终态，没有可执行的流转操作。</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {nextStatuses.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setTarget(status);
                setError(null);
              }}
              className={status === "CANCELLED" ? dangerButtonClass : secondaryButtonClass}
            >
              变更为「{ORDER_STATUS_LABELS[status]}」
            </button>
          ))}
        </div>
      )}

      {current === "CANCELLED" ? (
        <div className="border-line border-t pt-3">
          {deleteConfirm ? (
            <div className="rounded-2xl border border-[#e6c3c3] bg-[#fdf3f3] p-4">
              <p className="text-ink text-sm">确认永久删除这个订单？</p>
              <p className="text-muted mt-1 text-[11px] leading-5">
                删除后订单记录、关联网页、资料收集链接及所有关联图片（含对象存储文件）都会被清除，无法恢复。
              </p>
              {deleteError ? (
                <p role="alert" className="mt-2 text-xs text-[#9b3b3b]">
                  {deleteError}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={deleting}
                  className={dangerButtonClass}
                >
                  {deleting ? (
                    <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 aria-hidden className="h-4 w-4" />
                  )}
                  {deleting ? "删除中…" : "确认删除"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirm(false);
                    setDeleteError(null);
                  }}
                  disabled={deleting}
                  className={secondaryButtonClass}
                >
                  取消
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirm(true);
                  setDeleteError(null);
                }}
                className={dangerButtonClass}
              >
                <Trash2 aria-hidden className="h-4 w-4" />
                删除订单
              </button>
              <p className="text-muted mt-2 text-[11px] leading-5">
                已取消的订单可以永久删除，删除时会同时清除关联网页和客户上传的全部图片。
              </p>
            </>
          )}
        </div>
      ) : null}

      {target ? (
        <div className="border-line rounded-2xl border bg-[#fdfbf9] p-4">
          <p className="text-ink text-sm">
            确认将订单从「{ORDER_STATUS_LABELS[current]}」变更为「
            <span className="text-rose-deep font-medium">{ORDER_STATUS_LABELS[target]}</span>
            」？
          </p>
          <p className="text-muted mt-1 text-[11px]">
            变更会记录操作人与时间，不可撤销；如需回退请按状态机再次流转。
          </p>

          <label className="text-ink-soft mt-3 block text-xs font-medium" htmlFor="transition-note">
            变更备注（选填）
          </label>
          <textarea
            id="transition-note"
            className={`${inputClass} mt-1.5`}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="如：客户已确认素材齐全"
          />

          {error ? (
            <p role="alert" className="mt-2 text-xs text-[#9b3b3b]">
              {error}
            </p>
          ) : null}

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={confirmTransition}
              disabled={submitting}
              className={target === "CANCELLED" ? dangerButtonClass : primaryButtonClass}
            >
              {submitting ? "提交中…" : "确认变更"}
            </button>
            <button
              type="button"
              onClick={() => {
                setTarget(null);
                setError(null);
              }}
              className={secondaryButtonClass}
              disabled={submitting}
            >
              取消
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
