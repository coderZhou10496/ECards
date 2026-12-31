"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  Check,
  ExternalLink,
  Images,
  Link2,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api-client";
import { bgmTitle, normalizeBgmIconStyle } from "@/lib/bgm";
import { formatDateTime } from "@/lib/format";
import { formatMaterialDate } from "@/lib/material-collection";
import {
  getMaterialFormDefinition,
  isLongMaterialField,
  type MaterialFieldDefinition,
  type MaterialFormKey,
  type MaterialSubmissionData,
  type MaterialTimelineItem,
} from "@/lib/material-forms";
import { Toast } from "@/components/ui/toast";
import { MaterialCollectionBadge } from "@/components/ui/material-collection-badge";
import {
  cardClass,
  dangerButtonClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import { CopyLinkButton } from "@/features/pages/copy-link-button";
import type { AssetDto, MaterialCollectionDto, OrderTemplateDto } from "@/types/api";

type ConfirmAction = "regenerate" | "revoke" | "confirm";

const CONFIRM_COPY: Record<ConfirmAction, { text: string; label: string }> = {
  regenerate: {
    text: "重新生成后，旧链接会立即失效，客户需要打开新链接才能继续填写或修改。已提交的资料会保留。",
    label: "确认重新生成",
  },
  revoke: {
    text: "停用后，客户将无法再打开这个链接；已经提交的文字和照片仍会保留在后台，之后可以随时重新生成链接。",
    label: "确认停用链接",
  },
  confirm: {
    text: "确认资料无误后，客户将无法再修改已提交的内容。如后续需要客户补充，可以再点击「重新开放修改」。",
    label: "确认资料无误",
  },
};

const EXPIRY_OPTIONS = [
  { days: 3, label: "3 天" },
  { days: 7, label: "7 天（推荐）" },
  { days: 14, label: "14 天" },
  { days: 30, label: "30 天" },
];

/**
 * 订单详情里的「客户资料收集」面板：
 * - 未生成链接：选择有效期后生成；
 * - 已生成链接：复制/打开链接、重新生成、停用、确认资料、重新开放修改；
 * - 客户提交后：直接展示文字资料和照片缩略图，不必再到别处查找。
 */
export function OrderMaterialPanel({
  orderId,
  collection,
  orderTemplate,
}: {
  orderId: string;
  collection: MaterialCollectionDto | null;
  /** 订单当前选定的网页模板；历史未选模板的订单为 null */
  orderTemplate: OrderTemplateDto | null;
}) {
  const router = useRouter();
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ConfirmAction | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function runAction(
    key: string,
    request: () => Promise<unknown>,
    successText: string,
  ): Promise<void> {
    if (busy) return;
    setBusy(key);
    setActionError(null);
    try {
      await request();
      setToast({ type: "ok", text: successText });
      setConfirming(null);
      router.refresh();
    } catch (cause) {
      const message = cause instanceof ApiError ? cause.message : "操作失败，请稍后重试";
      setActionError(message);
      setToast({ type: "error", text: message });
    } finally {
      setBusy(null);
    }
  }

  function generateLink() {
    if (!orderTemplate) {
      setActionError("请先在订单信息中选择网页模板，再生成对应主题的资料收集链接");
      setToast({ type: "error", text: "请先选择网页模板" });
      return Promise.resolve();
    }
    return runAction(
      "generate",
      () =>
        apiRequest<{ collection: MaterialCollectionDto }>(
          `/api/admin/orders/${orderId}/material-link`,
          {
            method: "POST",
            json: { expiresInDays },
          },
        ),
      collection ? "链接已重新生成，旧链接已失效" : "资料收集链接已生成",
    );
  }

  function revokeLink() {
    return runAction(
      "revoke",
      () =>
        apiRequest<{ collection: MaterialCollectionDto }>(
          `/api/admin/orders/${orderId}/material-link`,
          { method: "DELETE" },
        ),
      "资料收集链接已停用",
    );
  }

  function updateStatus(action: "confirm" | "reopen") {
    return runAction(
      action,
      () =>
        apiRequest<{ collection: MaterialCollectionDto }>(`/api/admin/orders/${orderId}/material`, {
          method: "PATCH",
          json: { action },
        }),
      action === "confirm"
        ? "资料已确认，客户将无法再修改"
        : "已重新开放客户修改",
    );
  }

  function handleConfirm() {
    if (!confirming) return;
    if (confirming === "regenerate") void generateLink();
    else if (confirming === "revoke") void revokeLink();
    else void updateStatus("confirm");
  }

  const confirmed = Boolean(collection?.confirmedAt);
  const linkExpired = Boolean(collection?.linkExpired && !collection.revokedAt && !confirmed);
  const activeFormKey = collection?.formKey ?? orderTemplate?.formKey ?? null;
  const activeForm = activeFormKey ? getMaterialFormDefinition(activeFormKey) : null;

  return (
    <section className={`${cardClass} p-5`}>
      <Toast toast={toast} />

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-ink text-sm font-medium">客户资料收集</h2>
          <p className="text-muted mt-1 text-[11px] leading-5">
            生成专属链接发给客户，客户在手机上免登录按主题资料表填写并上传照片；提交后直接在这里查看。
          </p>
          {!orderTemplate ? (
            <p className="mt-1.5 text-[11px] leading-5 text-[#9b3b3b]">
              该订单还没有选择网页模板，请先在下方「订单信息」中选择模板，才能生成或重新生成对应主题的资料收集链接。
            </p>
          ) : activeForm ? (
            <p className="text-rose-deep mt-1.5 text-[11px]">
              当前模板：{orderTemplate.name} · 客户资料表：{activeForm.title}
            </p>
          ) : null}
        </div>
        {collection ? <MaterialCollectionBadge state={collection.state} /> : null}
      </div>

      {actionError ? (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-[#e6c3c3] bg-[#fdf3f3] px-3.5 py-2.5 text-xs leading-5 text-[#9b3b3b]"
        >
          {actionError}
        </div>
      ) : null}

      {!collection ? (
        <div className="border-line bg-[#fdfbf9] mt-4 rounded-xl border border-dashed p-4">
          <p className="text-ink-soft text-xs leading-6">
            还没有生成资料收集链接。选择链接有效期后点击生成，把链接发给客户即可开始收集。
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <label htmlFor="material-link-expiry" className="text-muted block text-[11px]">
                链接有效期
              </label>
              <select
                id="material-link-expiry"
                className={`${inputClass} w-36`}
                value={expiresInDays}
                onChange={(event) => setExpiresInDays(Number(event.target.value))}
                disabled={busy !== null}
              >
                {EXPIRY_OPTIONS.map((option) => (
                  <option key={option.days} value={option.days}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void generateLink()}
              disabled={busy !== null || !orderTemplate}
              className={primaryButtonClass}
              title={orderTemplate ? undefined : "请先在订单信息中选择网页模板"}
            >
              {busy === "generate" ? (
                <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
              ) : (
                <Link2 aria-hidden className="h-4 w-4" />
              )}
              生成资料收集链接
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="border-line mt-4 rounded-xl border bg-[#fdfbf9] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-muted text-[11px]">客户填写链接</p>
                <p className="text-ink mt-1 font-mono text-xs break-all">{collection.url}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <CopyLinkButton url={collection.url} />
                <a
                  href={collection.url}
                  target="_blank"
                  rel="noreferrer"
                  className="border-line text-ink-soft hover:border-rose/40 hover:text-rose-deep inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs"
                >
                  打开
                  <ExternalLink aria-hidden className="h-3 w-3" />
                </a>
              </div>
            </div>

            <div className="text-muted mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
              <span>链接有效期至 {formatDateTime(collection.tokenExpiresAt)}</span>
              {collection.revokedAt ? (
                <span className="text-[#9b3b3b]">
                  已停用：{formatDateTime(collection.revokedAt)}
                </span>
              ) : linkExpired ? (
                <span className="text-[#9b3b3b]">链接已过期，客户无法打开</span>
              ) : null}
              {collection.confirmedAt ? (
                <span className="text-[#2f6b3c]">
                  已确认：{formatDateTime(collection.confirmedAt)}
                </span>
              ) : null}
            </div>

            <p className="text-muted/80 mt-2 text-[11px] leading-5">
              客户提交后，在商家确认前都可以反复修改；确认、停用或过期后链接失效。重新生成链接会让旧链接立即失效。
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {collection.submittedAt ? (
              <p className="text-ink-soft text-xs leading-6">
                客户于 {formatDateTime(collection.submittedAt)} 提交（第 {collection.revision}{" "}
                次提交）
                {collection.confirmedAt
                  ? `，商家已于 ${formatDateTime(collection.confirmedAt)} 确认。`
                  : "。确认前客户仍可打开链接修改。"}
              </p>
            ) : (
              <p className="text-muted text-xs">客户还没有提交资料。</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {!confirmed ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirming("regenerate")}
                    disabled={busy !== null || !orderTemplate}
                    title={orderTemplate ? undefined : "请先在订单信息中选择网页模板"}
                    className={secondaryButtonClass}
                  >
                    {busy === "generate" ? (
                      <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw aria-hidden className="h-4 w-4" />
                    )}
                    重新生成链接
                  </button>
                  {!collection.revokedAt ? (
                    <button
                      type="button"
                      onClick={() => setConfirming("revoke")}
                      disabled={busy !== null}
                      className={dangerButtonClass}
                    >
                      {busy === "revoke" ? (
                        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                      ) : (
                        <Ban aria-hidden className="h-4 w-4" />
                      )}
                      停用链接
                    </button>
                  ) : null}
                </>
              ) : null}

              {collection.submittedAt && !collection.confirmedAt ? (
                <button
                  type="button"
                  onClick={() => setConfirming("confirm")}
                  disabled={busy !== null}
                  className={primaryButtonClass}
                >
                  <ShieldCheck aria-hidden className="h-4 w-4" />
                  确认资料无误
                </button>
              ) : null}

              {confirmed ? (
                <button
                  type="button"
                  onClick={() => void updateStatus("reopen")}
                  disabled={busy !== null}
                  className={secondaryButtonClass}
                >
                  {busy === "reopen" ? (
                    <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw aria-hidden className="h-4 w-4" />
                  )}
                  重新开放修改
                </button>
              ) : null}
            </div>

            {confirming ? (
              <div className="border-line bg-paper-deep/40 rounded-xl border p-3.5">
                <p className="text-ink-soft text-xs leading-6">{CONFIRM_COPY[confirming].text}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={busy !== null}
                    className={
                      confirming === "confirm" ? primaryButtonClass : dangerButtonClass
                    }
                  >
                    {busy ? (
                      <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                    ) : confirming === "confirm" ? (
                      <Check aria-hidden className="h-4 w-4" />
                    ) : null}
                    {CONFIRM_COPY[confirming].label}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(null)}
                    disabled={busy !== null}
                    className={secondaryButtonClass}
                  >
                    取消
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {collection.data ? (
            <SubmittedMaterialDetails
              formKey={collection.formKey}
              data={collection.data}
              photos={collection.photos}
            />
          ) : (
            <p className="bg-paper-deep/40 text-muted mt-4 rounded-xl px-4 py-3 text-xs leading-6">
              客户还没有提交资料。把上面的链接发给客户后，客户提交的文字和照片会自动出现在这里。
            </p>
          )}
        </>
      )}
    </section>
  );
}

function formatMaterialFieldValue(
  field: MaterialFieldDefinition,
  data: MaterialSubmissionData,
): string | MaterialTimelineItem[] | null {
  if (field.type === "timeline") {
    return data.timeline && data.timeline.length > 0 ? data.timeline : null;
  }
  if (field.type === "music") {
    if (!data.musicKey) return null;
    const title = bgmTitle(data.musicKey) || data.musicKey;
    return `${title}（图标方案 ${normalizeBgmIconStyle(data.musicStyle)}）`;
  }
  if (field.key === "heartbeatMoments" && data.heartbeatMomentsItems?.some((item) => item.trim())) {
    const rows = data.heartbeatMomentsItems
      .map((item, index) => {
        const text = item.trim();
        return text ? `第 ${index + 1} 张照片：\n${text}` : null;
      })
      .filter((item): item is string => Boolean(item));
    return rows.length > 0 ? rows.join("\n\n") : null;
  }
  if (field.key === "preparation" && data.preparationStories?.some((item) => item.trim())) {
    const rows = data.preparationStories
      .map((item, index) => {
        const text = item.trim();
        return text ? `第 ${index + 1} 张照片：\n${text}` : null;
      })
      .filter((item): item is string => Boolean(item));
    return rows.length > 0 ? rows.join("\n\n") : null;
  }
  const value = data[field.key];
  if (typeof value !== "string" || !value.trim()) return null;
  return field.type === "date" ? formatMaterialDate(value) : value;
}

function SubmittedMaterialDetails({
  formKey,
  data,
  photos,
}: {
  formKey: MaterialFormKey;
  data: MaterialSubmissionData;
  photos: AssetDto[];
}) {
  const definition = getMaterialFormDefinition(formKey);
  const photoMetaById = new Map((data.photosMeta ?? []).map((item) => [item.photoId, item]));

  // 按资料表的 8 个章节顺序逐章展示：每章先展示文字资料，再展示本章节照片；
  // 「写给你的信」章节不配置 photo，因此这一章不会出现照片。
  const chapterPhotoIds = new Set<string>();
  const chapterBlocks = definition.sections
    .map((section) => {
      const rows = section.fields
        .map((field) => ({ field, value: formatMaterialFieldValue(field, data) }))
        .filter(({ field, value }) => value !== null || field.required);
      const sectionPhotos = section.photo
        ? photos.filter((photo) => photoMetaById.get(photo.id)?.group === section.photo?.group)
        : [];
      for (const photo of sectionPhotos) chapterPhotoIds.add(photo.id);
      return { section, rows, sectionPhotos };
    })
    .filter(({ rows, sectionPhotos }) => rows.length > 0 || sectionPhotos.length > 0);

  const ungroupedPhotos = photos.filter((photo) => !chapterPhotoIds.has(photo.id));
  const isLegacyLove = formKey === "LOVE";

  const renderPhotos = (items: AssetDto[], startIndex = 0) => (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((photo, offset) => {
        const index = startIndex + offset;
        const meta = photoMetaById.get(photo.id);
        const isCover = data.coverPhotoId === photo.id;
        return (
          <li key={photo.id} className="border-line overflow-hidden rounded-xl border bg-white">
            <a
              href={photo.contentUrl}
              target="_blank"
              rel="noreferrer"
              className="bg-paper-deep group block"
              title="点击查看原图"
            >
              <div className="relative aspect-square">
                <Image
                  src={photo.contentUrl}
                  alt={
                    meta?.caption
                      ? `${meta.caption}（客户照片 ${index + 1}）`
                      : `客户照片 ${index + 1}`
                  }
                  width={240}
                  height={240}
                  unoptimized
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <span className="absolute top-1.5 left-1.5 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white">
                  {index + 1}
                </span>
                {isCover ? (
                  <span className="bg-rose-deep absolute top-1.5 right-1.5 rounded-full px-2 py-0.5 text-[10px] text-white">
                    封面
                  </span>
                ) : null}
              </div>
            </a>
            <div className="space-y-1 px-2.5 py-2 text-[10px] leading-5">
              {meta?.caption ? <p className="text-ink-soft break-words">{meta.caption}</p> : null}
              {meta?.location || meta?.date ? (
                <p className="text-muted">
                  {[meta.location, meta.date].filter(Boolean).join(" · ")}
                </p>
              ) : null}
              <a
                href={photo.contentUrl}
                target="_blank"
                rel="noreferrer"
                className="text-muted hover:text-rose-deep inline-block"
              >
                点击查看原图
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="border-line mt-5 border-t pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-ink flex items-center gap-1.5 text-sm font-medium">
            <Images aria-hidden className="text-rose-deep h-4 w-4" />
            客户提交的资料
          </h3>
          <p className="text-muted mt-1 text-[11px]">{definition.title}</p>
        </div>
        <span className="text-muted text-[11px]">共 {photos.length} 张照片</span>
      </div>

      {chapterBlocks.length > 0 ? (
        <div className="mt-4 space-y-4">
          {chapterBlocks.map(({ section, rows, sectionPhotos }) => {
            const milestoneTimeline =
              section.photo?.group === "milestone" ? (data.timeline ?? []) : [];
            const showMilestoneTimeline = milestoneTimeline.length > 0;
            const extraMilestonePhotos = showMilestoneTimeline
              ? sectionPhotos.slice(milestoneTimeline.length)
              : [];

            return (
              <div
                key={section.key}
                className="border-line bg-[#fdfbf9]/55 rounded-2xl border px-4 py-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-rose-deep/65 font-serif text-[11px] tracking-[0.16em]">
                      {section.step}
                    </span>
                    <p className="text-rose-deep text-xs font-medium tracking-[0.08em]">
                      {section.title}
                    </p>
                  </div>
                  {showMilestoneTimeline ? (
                    <span className="text-muted text-[11px]">
                      {milestoneTimeline.length} 个重要时刻 · {sectionPhotos.length} 张照片
                    </span>
                  ) : sectionPhotos.length > 0 ? (
                    <span className="text-muted text-[11px]">{sectionPhotos.length} 张照片</span>
                  ) : null}
                </div>

                {showMilestoneTimeline ? (
                  <div className="mt-3 space-y-3">
                    <ol className="space-y-3">
                      {milestoneTimeline.map((item, index) => {
                        const photo = sectionPhotos[index];
                        const meta = photo ? photoMetaById.get(photo.id) : undefined;
                        return (
                          <li
                            key={`${item.date ?? "undated"}-${index}`}
                            className="border-line flex flex-col gap-3 rounded-xl border bg-white px-4 py-3 sm:flex-row sm:items-start"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-ink text-xs font-medium">
                                {[formatMaterialDate(item.date), item.title]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                              {item.description ? (
                                <p className="text-ink-soft mt-1 text-xs leading-6 break-words whitespace-pre-wrap">
                                  {item.description}
                                </p>
                              ) : null}
                            </div>

                            {photo ? (
                              <div className="w-full shrink-0 space-y-1 sm:w-36">
                                <a
                                  href={photo.contentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="点击查看原图"
                                  className="border-line bg-paper-deep group block overflow-hidden rounded-xl border"
                                >
                                  <div className="relative aspect-[4/3] sm:aspect-square">
                                    <Image
                                      src={photo.contentUrl}
                                      alt={
                                        meta?.caption
                                          ? `${item.title}：${meta.caption}`
                                          : `${item.title}的照片`
                                      }
                                      width={240}
                                      height={240}
                                      unoptimized
                                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                                    />
                                    <span className="absolute top-1.5 left-1.5 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white">
                                      重要时刻 {index + 1}
                                    </span>
                                    {data.coverPhotoId === photo.id ? (
                                      <span className="bg-rose-deep absolute top-1.5 right-1.5 rounded-full px-2 py-0.5 text-[10px] text-white">
                                        封面
                                      </span>
                                    ) : null}
                                  </div>
                                </a>
                                {meta?.caption ? (
                                  <p className="text-ink-soft text-[10px] leading-5 break-words">
                                    {meta.caption}
                                  </p>
                                ) : null}
                                <a
                                  href={photo.contentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-muted hover:text-rose-deep inline-block text-[10px]"
                                >
                                  点击查看原图
                                </a>
                              </div>
                            ) : (
                              <span className="text-muted shrink-0 self-center rounded-full bg-[#f4f1ed] px-3 py-1 text-[11px]">
                                这个重要时刻未上传照片
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ol>

                    {extraMilestonePhotos.length > 0 ? (
                      <div>
                        <p className="text-muted text-[11px]">
                          未对应到具体重要时刻的额外照片（{extraMilestonePhotos.length} 张）
                        </p>
                        <div className="mt-2">
                          {renderPhotos(extraMilestonePhotos, milestoneTimeline.length)}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : rows.length > 0 ? (
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                    {rows.map(({ field, value }) => {
                      const long = isLongMaterialField(field.type);
                      const label = field.label.replace("（可选）", "");
                      return (
                        <div
                          key={field.key}
                          className={`rounded-xl bg-white px-4 py-3 ${
                            long ? "sm:col-span-2" : ""
                          }`}
                        >
                          <dt className="text-muted text-[11px]">{label}</dt>
                          <dd className="text-ink-soft mt-1.5 text-xs leading-6 break-words whitespace-pre-wrap">
                            {Array.isArray(value) ? (
                              <ol className="space-y-2">
                                {value.map((item, index) => (
                                  <li
                                    key={`${item.date}-${index}`}
                                    className="border-line border-l-2 pl-3"
                                  >
                                    <p className="text-ink font-medium">
                                      {[formatMaterialDate(item.date), item.title]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    </p>
                                    {item.description ? (
                                      <p className="text-ink-soft mt-0.5 leading-6">
                                        {item.description}
                                      </p>
                                    ) : null}
                                  </li>
                                ))}
                              </ol>
                            ) : value ? (
                              value
                            ) : (
                              <span className="text-muted">未填写</span>
                            )}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                ) : null}

                {!showMilestoneTimeline && sectionPhotos.length > 0 ? (
                  <div className={rows.length > 0 ? "mt-3" : "mt-3"}>
                    {renderPhotos(sectionPhotos)}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {ungroupedPhotos.length > 0 ? (
        <div className="mt-4">
          <p className="text-muted text-[11px]">
            {isLegacyLove
              ? `未分组照片（历史资料，${ungroupedPhotos.length} 张）`
              : `客户上传的照片（按客户提交顺序，${ungroupedPhotos.length} 张）`}
          </p>
          {isLegacyLove ? (
            <p className="text-muted/80 mt-1 text-[11px] leading-5">
              这些照片来自旧版资料，尚未对应到 8 个章节；客户重新打开资料链接并选择所属章节后，会自动显示在对应章节下。
            </p>
          ) : null}
          <div className="mt-2.5">{renderPhotos(ungroupedPhotos)}</div>
        </div>
      ) : null}

      {photos.length === 0 ? (
        <p className="text-muted mt-4 text-xs">客户本次提交没有上传照片。</p>
      ) : (
        <p className="text-muted/80 mt-3 text-[11px] leading-5">
          照片已上传到素材存储，并按订单归档；在阿里云 OSS 控制台可按对象 Key（orders/
          订单号/materials/...）或标签 orderNo 定位到本订单的客户照片。
        </p>
      )}
    </div>
  );
}
