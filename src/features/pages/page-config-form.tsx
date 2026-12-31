"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, Music, Plus, Star, Trash2, Upload } from "lucide-react";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import { randomUuid } from "@/lib/uuid";
import { Toast } from "@/components/ui/toast";
import type {
  FactItem,
  HeartbeatItem,
  LoveConfig,
  TimelineItem,
  WishItem,
} from "@/lib/validators/page-config.schema";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import type { AssetDto, PageDetail } from "@/types/api";

/** 页面配置编辑器：文案、相册、封面、背景音乐、时间轴、小情话、恋爱档案与心愿清单 */
export function PageConfigForm({ page }: { page: PageDetail }) {
  const router = useRouter();
  const initialConfig = page.config as LoveConfig;

  const [title, setTitle] = useState(page.title);
  const [config, setConfig] = useState<LoveConfig>({
    ...initialConfig,
    photos: initialConfig.photos ?? [],
    timeline: initialConfig.timeline ?? [],
    facts: initialConfig.facts ?? [],
    wishes: initialConfig.wishes ?? [],
    heartbeats: initialConfig.heartbeats ?? [],
  });
  const [assets, setAssets] = useState<AssetDto[]>(page.assets);

  const [uploading, setUploading] = useState<"IMAGE" | "AUDIO" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  /** 有未保存修改：相册/封面等操作只改本地状态，必须点保存才落库 */
  const [dirty, setDirty] = useState(false);

  const showToast = useCallback((next: { type: "ok" | "error"; text: string }) => {
    setToast(next);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const images = useMemo(() => assets.filter((asset) => asset.kind === "IMAGE"), [assets]);
  const audios = useMemo(() => assets.filter((asset) => asset.kind === "AUDIO"), [assets]);
  const photosInAlbum = new Set(config.photos.map((photo) => photo.assetId));

  function patchConfig(patch: Partial<LoveConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  }

  async function handleUpload(file: File, kind: "IMAGE" | "AUDIO") {
    setUploading(kind);
    setMessage(null);

    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    form.append("pageId", page.id);

    try {
      const data = await apiRequest<{ asset: AssetDto }>("/api/admin/assets", {
        method: "POST",
        body: form,
        timeoutMs: 60_000,
      });
      setAssets((prev) => [...prev, data.asset]);

      if (kind === "IMAGE") {
        // 上传即入相册：省掉「上传→再加入相册→再保存」三步，避免只传图却没进相册
        setConfig((prev) => ({
          ...prev,
          photos: [...prev.photos, { assetId: data.asset.id, caption: "" }],
          coverAssetId: prev.coverAssetId ?? data.asset.id,
        }));
        setDirty(true);
        setMessage({ type: "ok", text: "图片已上传并加入相册，记得点右下角保存" });
      } else {
        setMessage({ type: "ok", text: "音频已上传" });
        if (!config.musicAssetId) patchConfig({ musicAssetId: data.asset.id });
      }
    } catch (cause) {
      setMessage({
        type: "error",
        text: cause instanceof ApiError ? cause.message : "上传失败，请稍后重试",
      });
    } finally {
      setUploading(null);
    }
  }

  async function handleDeleteAsset(assetId: string) {
    setBusyAssetId(assetId);
    setMessage(null);

    try {
      await apiRequest(`/api/admin/assets/${assetId}`, { method: "DELETE" });
      setAssets((prev) => prev.filter((asset) => asset.id !== assetId));
      // 服务端已把该图从封面/相册/音乐里摘除，本地状态同步，避免保存时又写回去
      setConfig((prev) => ({
        ...prev,
        photos: prev.photos.filter((photo) => photo.assetId !== assetId),
        ...(prev.coverAssetId === assetId ? { coverAssetId: null } : {}),
        ...(prev.musicAssetId === assetId ? { musicAssetId: null } : {}),
      }));
      setMessage({ type: "ok", text: "图片已删除（云端文件同步清除）" });
    } catch (cause) {
      setMessage({
        type: "error",
        text: cause instanceof ApiError ? cause.message : "删除失败，请稍后重试",
      });
    } finally {
      setBusyAssetId(null);
    }
  }

  function addPhoto(assetId: string) {
    patchConfig({ photos: [...config.photos, { assetId, caption: "" }] });
  }

  function removePhoto(assetId: string) {
    patchConfig({
      photos: config.photos.filter((photo) => photo.assetId !== assetId),
      ...(config.coverAssetId === assetId ? { coverAssetId: null } : {}),
    });
  }

  function addTimelineItem() {
    const item: TimelineItem = {
      id: randomUuid().replace(/-/g, "").slice(0, 24),
      date: config.startDate,
      title: "",
      description: "",
    };
    patchConfig({ timeline: [...config.timeline, item] });
  }

  function addFactItem() {
    const item: FactItem = {
      id: randomUuid().replace(/-/g, "").slice(0, 24),
      label: "",
      value: "",
    };
    patchConfig({ facts: [...config.facts, item] });
  }

  function updateFactItem(id: string, patch: Partial<FactItem>) {
    patchConfig({
      facts: config.facts.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }

  function addWishItem() {
    const item: WishItem = {
      id: randomUuid().replace(/-/g, "").slice(0, 24),
      text: "",
      done: false,
    };
    patchConfig({ wishes: [...config.wishes, item] });
  }

  function updateWishItem(id: string, patch: Partial<WishItem>) {
    patchConfig({
      wishes: config.wishes.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }

  function addHeartbeatItem() {
    const item: HeartbeatItem = {
      id: randomUuid().replace(/-/g, "").slice(0, 24),
      text: "",
    };
    patchConfig({ heartbeats: [...config.heartbeats, item] });
  }

  function updateHeartbeatItem(id: string, text: string) {
    patchConfig({
      heartbeats: config.heartbeats.map((item) => (item.id === id ? { ...item, text } : item)),
    });
  }

  function updateTimelineItem(id: string, patch: Partial<TimelineItem>) {
    patchConfig({
      timeline: config.timeline.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setMessage(null);
    setErrors({});

    try {
      await apiRequest<{ page: PageDetail }>(`/api/admin/pages/${page.id}`, {
        method: "PATCH",
        json: { title, config },
      });
      showToast({ type: "ok", text: "页面配置已保存" });
      setDirty(false);
      router.refresh();
    } catch (cause) {
      if (cause instanceof ApiError) {
        showToast({ type: "error", text: cause.message });
        setErrors(fieldErrors(cause));
      } else {
        showToast({ type: "error", text: "保存失败，请稍后重试" });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="border-line rounded-2xl border bg-white p-5">
        <h2 className="text-ink text-sm font-medium">基本信息</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label className={labelClass} htmlFor="config-title">
              网页标题
            </label>
            <input
              id="config-title"
              className={inputClass}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
            />
            {errors.title ? <p className="text-[11px] text-[#9b3b3b]">{errors.title}</p> : null}
          </div>

          <div className="space-y-1.5">
            <label className={labelClass} htmlFor="config-partner-a">
              称呼一
            </label>
            <input
              id="config-partner-a"
              className={inputClass}
              value={config.partnerA}
              onChange={(event) => patchConfig({ partnerA: event.target.value })}
              maxLength={20}
            />
          </div>

          <div className="space-y-1.5">
            <label className={labelClass} htmlFor="config-partner-b">
              称呼二
            </label>
            <input
              id="config-partner-b"
              className={inputClass}
              value={config.partnerB}
              onChange={(event) => patchConfig({ partnerB: event.target.value })}
              maxLength={20}
            />
          </div>

          <div className="space-y-1.5">
            <label className={labelClass} htmlFor="config-start-date">
              恋爱起始日
            </label>
            <input
              id="config-start-date"
              type="date"
              className={inputClass}
              value={config.startDate}
              onChange={(event) => patchConfig({ startDate: event.target.value })}
            />
          </div>
        </div>
      </section>

      <section className="border-line rounded-2xl border bg-white p-5">
        <h2 className="text-ink text-sm font-medium">文案</h2>
        <p className="text-muted mt-1 text-[11px]">
          纯文本保存，前端渲染时不做 HTML 解析，避免 XSS。
        </p>

        <div className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label className={labelClass} htmlFor="config-letter">
              情书 / 告白正文
            </label>
            <textarea
              id="config-letter"
              className={inputClass}
              rows={8}
              maxLength={4000}
              value={config.letter}
              onChange={(event) => patchConfig({ letter: event.target.value })}
              placeholder="写下想对 TA 说的话…"
            />
            <p className="text-muted/80 text-[11px]">{config.letter.length} / 4000</p>
            {errors["config"] ? (
              <p className="text-[11px] text-[#9b3b3b]">{errors["config"]}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label className={labelClass} htmlFor="config-ending">
              结尾祝福
            </label>
            <input
              id="config-ending"
              className={inputClass}
              value={config.ending}
              onChange={(event) => patchConfig({ ending: event.target.value })}
              maxLength={200}
              placeholder="如：愿岁岁平安，年年有你"
            />
          </div>
        </div>
      </section>

      <section className="border-line rounded-2xl border bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-ink text-sm font-medium">照片与封面</h2>
            <p className="text-muted mt-1 text-[11px]">
              支持 JPG / PNG / WebP，超过 5MB
              会自动压缩后上传；上传后自动加入相册，首图自动设为封面。
            </p>
            <p className="text-muted/80 mt-0.5 text-[11px]">
              「移出相册」并保存后，该图片会连同云端文件一起删除，不可恢复。
            </p>
          </div>

          <label className={secondaryButtonClass}>
            <Upload aria-hidden className="h-4 w-4" />
            {uploading === "IMAGE" ? "上传中…" : "上传图片"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploading !== null}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleUpload(file, "IMAGE");
                event.target.value = "";
              }}
            />
          </label>
        </div>

        {images.length === 0 ? (
          <p className="bg-paper-deep/40 text-muted mt-4 rounded-xl px-4 py-3 text-xs">
            还没有图片素材。
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {images.map((asset) => {
              const inAlbum = photosInAlbum.has(asset.id);
              const isCover = config.coverAssetId === asset.id;

              return (
                <figure key={asset.id} className="border-line overflow-hidden rounded-xl border">
                  <div className="relative aspect-4/3 bg-[#f4efeb]">
                    <Image
                      src={asset.contentUrl}
                      alt={asset.altText ?? "页面图片素材"}
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 45vw, 220px"
                      className="object-cover"
                    />
                    {isCover ? (
                      <span className="bg-rose-deep absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] text-white">
                        封面
                      </span>
                    ) : null}
                  </div>

                  <figcaption className="space-y-2 p-2">
                    <p className="text-muted truncate text-[10px]">
                      {(asset.sizeBytes / 1024).toFixed(0)} KB
                    </p>
                    <p
                      className="text-muted/80 truncate text-[9px]"
                      title={`OSS 路径：${asset.objectKey}`}
                    >
                      OSS: {asset.objectKey}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {inAlbum ? (
                        <button
                          type="button"
                          onClick={() => removePhoto(asset.id)}
                          className="text-[11px] text-[#9b3b3b] underline"
                        >
                          移出相册
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addPhoto(asset.id)}
                          className="text-rose-deep text-[11px] underline"
                        >
                          加入相册
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => patchConfig({ coverAssetId: asset.id })}
                        className="text-muted inline-flex items-center gap-0.5 text-[11px] underline"
                      >
                        <Star aria-hidden className="h-3 w-3" />
                        设为封面
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteAsset(asset.id)}
                        disabled={busyAssetId === asset.id}
                        className="text-muted inline-flex items-center gap-0.5 text-[11px] underline disabled:opacity-50"
                      >
                        <Trash2 aria-hidden className="h-3 w-3" />
                        删除
                      </button>
                    </div>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        )}

        {config.photos.length > 0 ? (
          <div className="border-line mt-5 space-y-2 border-t pt-4">
            <p className="text-ink text-xs font-medium">相册顺序与图注</p>
            {config.photos.map((photo, index) => (
              <div key={photo.assetId} className="flex items-center gap-2">
                <span className="text-muted w-6 text-xs">{index + 1}</span>
                <input
                  className={inputClass}
                  value={photo.caption}
                  maxLength={60}
                  placeholder="图注（选填）"
                  onChange={(event) =>
                    patchConfig({
                      photos: config.photos.map((item) =>
                        item.assetId === photo.assetId
                          ? { ...item, caption: event.target.value }
                          : item,
                      ),
                    })
                  }
                />
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <section className="border-line rounded-2xl border bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-ink text-sm font-medium">背景音乐</h2>
            <p className="text-muted mt-1 text-[11px]">MP3 / M4A / AAC，单个不超过 10MB。</p>
          </div>

          <label className={secondaryButtonClass}>
            <Upload aria-hidden className="h-4 w-4" />
            {uploading === "AUDIO" ? "上传中…" : "上传音频"}
            <input
              type="file"
              accept="audio/mpeg,audio/mp4,audio/aac"
              className="hidden"
              disabled={uploading !== null}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleUpload(file, "AUDIO");
                event.target.value = "";
              }}
            />
          </label>
        </div>

        {audios.length === 0 ? (
          <p className="bg-paper-deep/40 text-muted mt-4 rounded-xl px-4 py-3 text-xs">
            还没有音频素材。上传后可选择一首作为背景音乐。
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {audios.map((asset) => (
              <li
                key={asset.id}
                className="border-line flex items-center justify-between gap-3 rounded-xl border px-3 py-2"
              >
                <label className="flex min-w-0 items-center gap-2 text-xs">
                  <input
                    type="radio"
                    name="music"
                    checked={config.musicAssetId === asset.id}
                    onChange={() => patchConfig({ musicAssetId: asset.id })}
                  />
                  <Music aria-hidden className="text-muted h-3.5 w-3.5" />
                  <span className="text-ink-soft truncate">
                    {asset.altText || `音频 ${asset.id.slice(-6)}`}
                  </span>
                  <span className="text-muted/70 shrink-0 text-[10px]">
                    {(asset.sizeBytes / 1024).toFixed(0)} KB
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => void handleDeleteAsset(asset.id)}
                  disabled={busyAssetId === asset.id || config.musicAssetId === asset.id}
                  className="text-muted text-[11px] underline disabled:opacity-40"
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
        )}

        {config.musicAssetId ? (
          <button
            type="button"
            onClick={() => patchConfig({ musicAssetId: null })}
            className="text-muted mt-3 text-[11px] underline"
          >
            取消背景音乐
          </button>
        ) : null}
      </section>

      <section className="border-line rounded-2xl border bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-ink text-sm font-medium">重要事件时间轴</h2>
            <p className="text-muted mt-1 text-[11px]">最多 30 条，按填写顺序展示。</p>
          </div>

          <button type="button" onClick={addTimelineItem} className={secondaryButtonClass}>
            <Plus aria-hidden className="h-4 w-4" />
            添加节点
          </button>
        </div>

        {config.timeline.length === 0 ? (
          <p className="bg-paper-deep/40 text-muted mt-4 rounded-xl px-4 py-3 text-xs">
            还没有时间轴节点。
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {config.timeline.map((item, index) => (
              <li key={item.id} className="border-line rounded-xl border p-3">
                <div className="grid gap-2 sm:grid-cols-[140px_1fr_auto]">
                  <input
                    type="date"
                    className={inputClass}
                    value={item.date}
                    aria-label={`第 ${index + 1} 个节点日期`}
                    onChange={(event) => updateTimelineItem(item.id, { date: event.target.value })}
                  />
                  <input
                    className={inputClass}
                    value={item.title}
                    maxLength={40}
                    placeholder="事件标题，如：第一次旅行"
                    aria-label={`第 ${index + 1} 个节点标题`}
                    onChange={(event) => updateTimelineItem(item.id, { title: event.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({
                        timeline: config.timeline.filter((entry) => entry.id !== item.id),
                      })
                    }
                    className="text-muted flex items-center justify-center rounded-xl px-2 text-[11px] underline"
                  >
                    删除
                  </button>
                </div>
                <textarea
                  className={`${inputClass} mt-2`}
                  rows={2}
                  maxLength={200}
                  value={item.description}
                  placeholder="补充描述（选填）"
                  aria-label={`第 ${index + 1} 个节点描述`}
                  onChange={(event) =>
                    updateTimelineItem(item.id, { description: event.target.value })
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-line rounded-2xl border bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-ink text-sm font-medium">心动瞬间 · 想对你说的小情话</h2>
            <p className="text-muted mt-1 text-[11px]">
              一行一句短句，如「你没看我的时候，我其实一直在看你」，最多 30 句；不填则不展示该章节。
            </p>
          </div>

          <button type="button" onClick={addHeartbeatItem} className={secondaryButtonClass}>
            <Plus aria-hidden className="h-4 w-4" />
            添加一句
          </button>
        </div>

        {config.heartbeats.length === 0 ? (
          <p className="bg-paper-deep/40 text-muted mt-4 rounded-xl px-4 py-3 text-xs">
            还没有小情话。添加后，三套模板都会多出一个「心动瞬间」章节。
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {config.heartbeats.map((item, index) => (
              <li key={item.id} className="border-line rounded-xl border p-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-muted w-5 shrink-0 text-center text-[10px] tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <input
                    className={inputClass}
                    value={item.text}
                    maxLength={80}
                    placeholder="一句想对 TA 说的话"
                    aria-label={`第 ${index + 1} 句小情话`}
                    onChange={(event) => updateHeartbeatItem(item.id, event.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({
                        heartbeats: config.heartbeats.filter((entry) => entry.id !== item.id),
                      })
                    }
                    className="text-muted shrink-0 rounded-xl px-2 text-[11px] underline"
                  >
                    删除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-line rounded-2xl border bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-ink text-sm font-medium">关于我们 · 恋爱档案</h2>
            <p className="text-muted mt-1 text-[11px]">
              问答式小档案，如「第一次见面 / 朋友的生日会」，最多 12 条；不填则不展示该章节。
            </p>
          </div>

          <button type="button" onClick={addFactItem} className={secondaryButtonClass}>
            <Plus aria-hidden className="h-4 w-4" />
            添加一条
          </button>
        </div>

        {config.facts.length === 0 ? (
          <p className="bg-paper-deep/40 text-muted mt-4 rounded-xl px-4 py-3 text-xs">
            还没有恋爱档案。添加后，三套模板都会多出一个「关于我们」章节。
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {config.facts.map((item, index) => (
              <li key={item.id} className="border-line rounded-xl border p-3">
                <div className="grid gap-2 sm:grid-cols-[170px_1fr_auto]">
                  <input
                    className={inputClass}
                    value={item.label}
                    maxLength={20}
                    placeholder="标题，如：第一次见面"
                    aria-label={`第 ${index + 1} 条档案标题`}
                    onChange={(event) => updateFactItem(item.id, { label: event.target.value })}
                  />
                  <input
                    className={inputClass}
                    value={item.value}
                    maxLength={80}
                    placeholder="内容，如：2021.05.20 朋友的生日会"
                    aria-label={`第 ${index + 1} 条档案内容`}
                    onChange={(event) => updateFactItem(item.id, { value: event.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({ facts: config.facts.filter((entry) => entry.id !== item.id) })
                    }
                    className="text-muted flex items-center justify-center rounded-xl px-2 text-[11px] underline"
                  >
                    删除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-line rounded-2xl border bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-ink text-sm font-medium">一起完成的事 · 心愿清单</h2>
            <p className="text-muted mt-1 text-[11px]">
              最多 20 个心愿；勾选「已实现」会在模板里变成完成状态，展示在「写给你」之前。
            </p>
          </div>

          <button type="button" onClick={addWishItem} className={secondaryButtonClass}>
            <Plus aria-hidden className="h-4 w-4" />
            添加心愿
          </button>
        </div>

        {config.wishes.length === 0 ? (
          <p className="bg-paper-deep/40 text-muted mt-4 rounded-xl px-4 py-3 text-xs">
            还没有心愿。写下想一起做的事，模板会多出一个「心愿清单」章节。
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {config.wishes.map((item, index) => (
              <li key={item.id} className="border-line rounded-xl border p-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.done}
                    aria-label={`第 ${index + 1} 个心愿是否已实现`}
                    onClick={() => updateWishItem(item.id, { done: !item.done })}
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${
                      item.done
                        ? "border-rose bg-rose text-white"
                        : "border-line text-transparent hover:border-rose/50"
                    }`}
                  >
                    <Check aria-hidden className="h-3.5 w-3.5" />
                  </button>
                  <input
                    className={inputClass}
                    value={item.text}
                    maxLength={80}
                    placeholder="心愿，如：一起去看一次极光"
                    aria-label={`第 ${index + 1} 个心愿内容`}
                    onChange={(event) => updateWishItem(item.id, { text: event.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({ wishes: config.wishes.filter((entry) => entry.id !== item.id) })
                    }
                    className="text-muted shrink-0 rounded-xl px-2 text-[11px] underline"
                  >
                    删除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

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

      <div className="border-line sticky bottom-0 -mx-4 border-t bg-[#faf7f4]/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px]">
            {dirty ? (
              <span className="text-[#9b3b3b]">
                有未保存的修改（相册、封面、文案都需点右侧按钮才生效）
              </span>
            ) : (
              <span className="text-muted">
                本区只保存内容配置；发布 / 下架 / 归档在页面顶部的「网页状态」中操作。
              </span>
            )}
          </p>
          <button type="submit" className={primaryButtonClass} disabled={submitting}>
            {submitting ? "保存中…" : dirty ? "保存配置 *" : "保存配置"}
          </button>
        </div>
      </div>

      <Toast toast={toast} />
    </form>
  );
}
