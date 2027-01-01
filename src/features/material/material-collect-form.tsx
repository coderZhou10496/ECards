"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  Pause,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import {
  BGM_ICON_STYLE_OPTIONS,
  bgmPublicUrl,
  bgmTracksForTheme,
  DEFAULT_BGM_ICON_STYLE,
  normalizeBgmIconStyle,
  type BgmIconStyle,
} from "@/lib/bgm";
import { MusicStyleIcon } from "@/features/music/music-button-icons";
import { randomLoveQuote } from "@/lib/love-quotes";
import { MATERIAL_PREVIEW_PATH } from "@/lib/material-preview";
import { formatDateTime } from "@/lib/format";
import type { PublicMaterialState } from "@/lib/material-collection";
import {
  getMaterialFormDefinition,
  MATERIAL_TIMELINE_MAX,
  MATERIAL_PHOTO_GROUP_LABELS,
  type MaterialFieldDefinition,
  type MaterialFormKey,
  type MaterialSectionPhotoConfig,
  type MaterialPhotoGroup,
  type MaterialPhotoMeta,
  type MaterialSubmissionData,
  type MaterialTimelineItem,
} from "@/lib/material-forms";
import { validateMaterialSubmission } from "@/lib/validators/material.schema";
import { randomUuid } from "@/lib/uuid";
import { Toast } from "@/components/ui/toast";
import {
  MaterialPhotoViewer,
  PhotoZoomHint,
  type MaterialPhotoViewerItem,
} from "./material-photo-viewer";
import type { PublicMaterialCollection, PublicMaterialPhoto } from "@/types/api";

type TimelineDraft = {
  key: string;
  date: string;
  title: string;
  description: string;
};

type PhotoMetaDraft = {
  group: MaterialPhotoGroup | "";
  caption: string;
  location: string;
  date: string;
};

type FormState = {
  yourName: string;
  senderName: string;
  recipientName: string;
  importantDate: string;
  firstMeetingDate: string;
  story: string;
  heartbeatMoments: string;
  heartbeatMomentsItems: string[];
  feelings: string;
  preparation: string;
  preparationStories: string[];
  message: string;
  letter: string;
  letterDate: string;
  ending: string;
  accentColor: string;
  musicNote: string;
  musicKey: string;
  musicStyle: BgmIconStyle;
  extraNote: string;
  timeline: TimelineDraft[];
};

type TextFieldKey = Exclude<
  keyof FormState,
  "timeline" | "heartbeatMomentsItems" | "preparationStories"
>;

function emptyForm(): FormState {
  return {
    yourName: "",
    senderName: "",
    recipientName: "",
    importantDate: "",
    firstMeetingDate: "",
    story: "",
    heartbeatMoments: "",
    heartbeatMomentsItems: Array.from({ length: 6 }, () => ""),
    feelings: "",
    preparation: "",
    preparationStories: Array.from({ length: 3 }, () => ""),
    message: "",
    letter: "",
    letterDate: "",
    ending: "",
    accentColor: "",
    musicNote: "",
    musicKey: "",
    musicStyle: DEFAULT_BGM_ICON_STYLE,
    extraNote: "",
    timeline: [],
  };
}

function emptyPhotoMeta(): PhotoMetaDraft {
  return { group: "", caption: "", location: "", date: "" };
}

function photoMetaFromData(data: MaterialSubmissionData | null): Record<string, PhotoMetaDraft> {
  const map: Record<string, PhotoMetaDraft> = {};
  for (const item of data?.photosMeta ?? []) {
    map[item.photoId] = {
      group: item.group ?? "",
      caption: item.caption ?? "",
      location: item.location ?? "",
      date: item.date ?? "",
    };
  }
  return map;
}

function draftFromTimeline(items: MaterialTimelineItem[] | undefined): TimelineDraft[] {
  // 初始行 key 必须由数据稳定推导，不能在服务端和客户端分别随机生成，
  // 否则输入框 id / label htmlFor 会不一致并触发 React 水合报错。
  return (items ?? []).map((item, index) => ({
    key: `timeline-saved-${index}`,
    date: item.date ?? "",
    title: item.title,
    description: item.description ?? "",
  }));
}

/** 旧资料兼容：按时间轴顺序，把已有的「重要时刻」照片依次挂到各条重要时刻下 */
function timelinePhotoMapFromData(
  rows: TimelineDraft[],
  photos: PublicMaterialPhoto[],
  data: MaterialSubmissionData | null,
): Record<string, string> {
  const metaById = new Map((data?.photosMeta ?? []).map((item) => [item.photoId, item]));
  const milestonePhotos = photos.filter(
    (photo) => metaById.get(photo.id)?.group === "milestone",
  );
  const map: Record<string, string> = {};
  rows.forEach((row, index) => {
    const photo = milestonePhotos[index];
    if (photo) map[row.key] = photo.id;
  });
  return map;
}

function heartbeatItemsFromData(data: MaterialSubmissionData | null): string[] {
  const saved = data?.heartbeatMomentsItems;
  if (saved && saved.some((item) => item.trim())) {
    return Array.from({ length: 6 }, (_, index) => saved[index] ?? "");
  }
  const legacy = (data?.heartbeatMoments ?? "").trim();
  const blocks = legacy
    ? legacy
        .split(/\n\s*\n/)
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
  return Array.from({ length: 6 }, (_, index) => blocks[index] ?? "");
}

function preparationStoriesFromData(data: MaterialSubmissionData | null): string[] {
  const saved = data?.preparationStories;
  if (saved && saved.some((item) => item.trim())) {
    return Array.from({ length: 3 }, (_, index) => saved[index] ?? "");
  }
  // 旧版整章故事：保留到第 1 张照片对应槽位，后续由客户继续拆分
  return ["", "", ""].map((_, index) => (index === 0 ? (data?.preparation ?? "") : ""));
}

function formFromData(data: MaterialSubmissionData | null): FormState {
  if (!data) return emptyForm();
  return {
    yourName: data.yourName ?? "",
    senderName: data.senderName ?? "",
    recipientName: data.recipientName ?? "",
    importantDate: data.importantDate ?? "",
    firstMeetingDate: data.firstMeetingDate ?? "",
    story: data.story ?? "",
    heartbeatMoments: data.heartbeatMoments ?? "",
    heartbeatMomentsItems: heartbeatItemsFromData(data),
    feelings: data.feelings ?? "",
    preparation: data.preparation ?? "",
    preparationStories: preparationStoriesFromData(data),
    message: data.message ?? "",
    letter: data.letter ?? "",
    letterDate: data.letterDate ?? "",
    ending: data.ending ?? "",
    accentColor: data.accentColor ?? "",
    musicNote: data.musicNote ?? "",
    musicKey: data.musicKey ?? "",
    musicStyle: normalizeBgmIconStyle(data.musicStyle),
    extraNote: data.extraNote ?? "",
    timeline: draftFromTimeline(data.timeline),
  };
}

function hasTimelineContent(row: TimelineDraft): boolean {
  return Boolean(row.date.trim() || row.title.trim() || row.description.trim());
}

function buildSubmissionPayload(
  formKey: MaterialFormKey,
  form: FormState,
  photos: PublicMaterialPhoto[],
  photoMeta: Record<string, PhotoMetaDraft>,
  coverPhotoId: string,
  timelinePhotoMap: Record<string, string>,
): Record<string, unknown> {
  const timeline = form.timeline
    .filter(hasTimelineContent)
    .map((row) => ({
      date: row.date.trim(),
      title: row.title.trim(),
      description: row.description.trim(),
    }));

  // 重要时刻照片按时间轴条目顺序排列，保证后端生成网页时第 N 张照片对应第 N 个重要时刻
  const milestoneOrderedIds: string[] = [];
  for (const row of form.timeline) {
    const photoId = timelinePhotoMap[row.key];
    if (photoId && photos.some((photo) => photo.id === photoId) && !milestoneOrderedIds.includes(photoId)) {
      milestoneOrderedIds.push(photoId);
    }
  }
  for (const photo of photos) {
    if (photoMeta[photo.id]?.group === "milestone" && !milestoneOrderedIds.includes(photo.id)) {
      milestoneOrderedIds.push(photo.id);
    }
  }
  const orderedMilestonePhotos = milestoneOrderedIds
    .map((photoId) => photos.find((photo) => photo.id === photoId))
    .filter((photo): photo is PublicMaterialPhoto => Boolean(photo));
  let milestoneCursor = 0;
  const orderedPhotos = photos.map((photo) =>
    photoMeta[photo.id]?.group === "milestone"
      ? (orderedMilestonePhotos[milestoneCursor++] ?? photo)
      : photo,
  );

  const payload: Record<string, unknown> = {
    yourName: form.yourName,
    senderName: form.senderName,
    recipientName: form.recipientName,
    firstMeetingDate: form.firstMeetingDate,
    story: form.story,
    feelings: form.feelings,
    preparation:
      formKey === "PROPOSAL"
        ? form.preparationStories.map((item) => item.trim()).filter(Boolean).join("\n\n")
        : form.preparation,
    message: form.message,
    letter: form.letter,
    letterDate: form.letterDate,
    ending: form.ending,
    accentColor: form.accentColor,
    musicNote: form.musicNote,
    musicKey: form.musicKey,
    musicStyle: form.musicStyle,
    extraNote: form.extraNote,
    photoIds: orderedPhotos.map((photo) => photo.id),
  };
  // 恋爱表白的心动瞬间按照片分别收集，同时保留合并文案兼容旧数据
  if (formKey === "PROPOSAL") {
    const heartbeatItems = form.heartbeatMomentsItems.map((item) => item.trim());
    payload.heartbeatMomentsItems = heartbeatItems;
    payload.heartbeatMoments = heartbeatItems.filter(Boolean).join("\n\n");
    const preparationStories = form.preparationStories.map((item) => item.trim());
    payload.preparationStories = preparationStories;
  }
  // 恋爱纪念日才采集纪念日与时间轴；表白资料表不提交这些字段（服务端也会按 formKey 过滤）
  if (form.importantDate) payload.importantDate = form.importantDate;
  if (timeline.length > 0) payload.timeline = timeline;
  if (coverPhotoId && photos.some((photo) => photo.id === coverPhotoId)) {
    payload.coverPhotoId = coverPhotoId;
  }

  const photosMeta: MaterialPhotoMeta[] = [];
  for (const photo of orderedPhotos) {
    const meta = photoMeta[photo.id];
    if (!meta) continue;
    const entry: MaterialPhotoMeta = { photoId: photo.id };
    if (meta.group) entry.group = meta.group;
    if (meta.caption.trim()) entry.caption = meta.caption.trim();
    if (meta.location.trim()) entry.location = meta.location.trim();
    if (meta.date) entry.date = meta.date;
    if (
      entry.group ||
      entry.caption ||
      entry.location ||
      entry.date
    ) {
      photosMeta.push(entry);
    }
  }
  if (photosMeta.length > 0) payload.photosMeta = photosMeta;
  return payload;
}

const fieldInputClass =
  "min-h-12 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-muted/55 transition focus:border-rose/70 focus:outline-none focus:ring-2 focus:ring-rose/15 disabled:opacity-60";
const fieldTextareaClass = `${fieldInputClass} min-h-28 resize-y py-3 leading-7`;
const smallLabelClass = "text-ink-soft block text-xs font-medium";

function SectionCard({
  step,
  title,
  hint,
  children,
}: {
  step: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-line rounded-[24px] border bg-white/80 p-5 shadow-[0_12px_32px_rgba(80,50,40,0.04)] sm:p-6">
      <div className="flex items-start gap-3">
        <span className="text-rose-deep/70 mt-0.5 font-serif text-sm tracking-[0.18em]">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="text-ink font-serif text-lg leading-snug">{title}</h2>
          {hint ? <p className="text-muted mt-1.5 text-xs leading-6">{hint}</p> : null}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function FormField({
  id,
  label,
  required,
  hint,
  error,
  action,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const fieldKey = id.startsWith("collect-") ? id.slice("collect-".length) : id;
  return (
    <div className="space-y-2" data-field-key={fieldKey}>
      <label htmlFor={id} className="text-ink-soft block text-sm font-medium">
        {label}
        {required ? <span className="text-rose-deep ml-1">*</span> : null}
      </label>
      {action ? <div className="flex justify-end">{action}</div> : null}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-[#9b3b3b]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-muted text-xs leading-5">{hint}</p>
      ) : null}
    </div>
  );
}

export function MaterialCollectForm({
  token,
  initial,
}: {
  token: string;
  initial: PublicMaterialCollection;
}) {
  const formKey = initial.formKey;
  const definition = getMaterialFormDefinition(formKey);
  const [state, setState] = useState<PublicMaterialState>(initial.state);
  const [form, setForm] = useState<FormState>(() => formFromData(initial.data));
  const [timelinePhotoMap, setTimelinePhotoMap] = useState<Record<string, string>>(() =>
    timelinePhotoMapFromData(
      formFromData(initial.data).timeline,
      initial.photos,
      initial.data,
    ),
  );
  const [photos, setPhotos] = useState<PublicMaterialPhoto[]>(initial.photos);
  const [photoMeta, setPhotoMeta] = useState<Record<string, PhotoMetaDraft>>(() =>
    photoMetaFromData(initial.data),
  );
  const [coverPhotoId, setCoverPhotoId] = useState<string>(initial.data?.coverPhotoId ?? "");
  const [submittedAt, setSubmittedAt] = useState<string | null>(initial.submittedAt);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadingTimelineRow, setUploadingTimelineRow] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [photoViewer, setPhotoViewer] = useState<{
    items: MaterialPhotoViewerItem[];
    index: number;
  } | null>(null);

  function openPhotoViewer(
    photoList: PublicMaterialPhoto[],
    startIndex: number,
    altPrefix: string,
  ) {
    if (photoList.length === 0) return;
    const items = photoList.map((photo, index) => ({
      src: photo.url,
      alt: `${altPrefix} ${index + 1}`,
    }));
    setPhotoViewer({
      items,
      index: Math.min(Math.max(startIndex, 0), items.length - 1),
    });
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);


  const maxPhotos = initial.maxPhotos;
  const confirmed = state === "CONFIRMED";
  const locked = submitting || confirmed;
  const activeTimeline = form.timeline.filter(hasTimelineContent);

  function updateField<K extends TextFieldKey>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function updateHeartbeatMoment(index: number, value: string) {
    setForm((prev) => {
      const next = [...prev.heartbeatMomentsItems];
      next[index] = value;
      return { ...prev, heartbeatMomentsItems: next };
    });
  }

  function updatePreparationStory(index: number, value: string) {
    setForm((prev) => {
      const next = [...prev.preparationStories];
      next[index] = value;
      return { ...prev, preparationStories: next };
    });
  }

  function handleMusicChange(value: string) {
    const audio = previewAudioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setPreviewPlaying(false);
    setPreviewFailed(false);
    updateField("musicKey", value);
  }

  function togglePreview() {
    const audio = previewAudioRef.current;
    if (!audio || !form.musicKey) return;
    if (previewPlaying) {
      audio.pause();
      setPreviewPlaying(false);
      return;
    }
    audio.play().then(
      () => {
        setPreviewPlaying(true);
        setPreviewFailed(false);
      },
      () => {
        setPreviewPlaying(false);
        setPreviewFailed(true);
      },
    );
  }

  function updatePhotoMeta(photoId: string, patch: Partial<PhotoMetaDraft>) {
    setPhotoMeta((prev) => ({
      ...prev,
      [photoId]: { ...(prev[photoId] ?? emptyPhotoMeta()), ...patch },
    }));
    // 把照片归到「首页开场」且还没有封面时，自动作为首屏封面
    if ((patch.group === "opening" || patch.group === "proposalOpening") && !coverPhotoId) {
      setCoverPhotoId(photoId);
    }
  }

  function photoGroupOf(photoId: string): MaterialPhotoGroup | "" {
    return photoMeta[photoId]?.group ?? "";
  }

  function clearTimelineErrors() {
    setErrors((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const key of Object.keys(next)) {
        if (key === "timeline" || key.startsWith("timeline.")) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }

  function addTimelineRow() {
    if (locked) return;
    if (form.timeline.length >= MATERIAL_TIMELINE_MAX) return;
    clearTimelineErrors();
    setForm((prev) => ({
      ...prev,
      timeline: [...prev.timeline, { key: randomUuid(), date: "", title: "", description: "" }],
    }));
  }

  function updateTimelineRow(
    key: string,
    patch: Partial<Pick<TimelineDraft, "date" | "title" | "description">>,
  ) {
    clearTimelineErrors();
    setForm((prev) => ({
      ...prev,
      timeline: prev.timeline.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    }));
  }

  async function removeTimelineRow(key: string) {
    if (deletingId || uploading || locked) return;
    const photoId = timelinePhotoMap[key];
    const photo = photoId ? photos.find((item) => item.id === photoId) : undefined;
    if (photo) {
      if (
        typeof window !== "undefined" &&
        !window.confirm("删除这个重要时刻会同时删除它的照片，确定删除吗？")
      ) {
        return;
      }
      const deleted = await deletePhotoAsset(photo);
      if (!deleted) return;
    }
    clearTimelineErrors();
    setForm((prev) => ({ ...prev, timeline: prev.timeline.filter((row) => row.key !== key) }));
    setTimelinePhotoMap((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleTimelinePhotoUpload(rowKey: string, fileList: FileList | null) {
    if (!fileList || uploading || locked) return;
    const file = fileList[0];
    if (!file) return;
    setUploadError(null);

    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (file.type && !allowedTypes.has(file.type.toLowerCase())) {
      setUploadError("仅支持 JPG / PNG / WebP 照片。");
      return;
    }
    if (photos.length >= maxPhotos) {
      setToast({ type: "error", text: `最多上传 ${maxPhotos} 张照片，请先删除旧照片` });
      return;
    }

    setUploading(true);
    setUploadingTimelineRow(rowKey);
    setUploadProgress(null);
    const body = new FormData();
    body.append("file", file);
    try {
      const data = await apiRequest<{ asset: PublicMaterialPhoto }>(
        `/api/public/material/${token}/assets`,
        { method: "POST", body, timeoutMs: 120_000 },
      );
      setPhotos((prev) => [...prev, data.asset]);
      setPhotoMeta((prev) => ({
        ...prev,
        [data.asset.id]: {
          ...(prev[data.asset.id] ?? emptyPhotoMeta()),
          group: "milestone",
        },
      }));
      setTimelinePhotoMap((prev) => ({ ...prev, [rowKey]: data.asset.id }));
      setToast({ type: "ok", text: "重要时刻照片已上传" });
    } catch (cause) {
      setUploadError(
        cause instanceof ApiError ? cause.message : "照片上传失败，请检查网络后重试",
      );
    } finally {
      setUploading(false);
      setUploadingTimelineRow(null);
    }
  }

  function removePhotoFromState(photoId: string) {
    setPhotos((prev) => prev.filter((item) => item.id !== photoId));
    setPhotoMeta((prev) => {
      if (!(photoId in prev)) return prev;
      const next = { ...prev };
      delete next[photoId];
      return next;
    });
    setTimelinePhotoMap((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [rowKey, mappedPhotoId] of Object.entries(next)) {
        if (mappedPhotoId === photoId) {
          delete next[rowKey];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setCoverPhotoId((prev) => (prev === photoId ? "" : prev));
  }

  async function deletePhotoAsset(photo: PublicMaterialPhoto): Promise<boolean> {
    setDeletingId(photo.id);
    setUploadError(null);
    try {
      await apiRequest<{ deleted: true }>(`/api/public/material/${token}/assets/${photo.id}`, {
        method: "DELETE",
      });
      removePhotoFromState(photo.id);
      return true;
    } catch (cause) {
      setToast({
        type: "error",
        text: cause instanceof ApiError ? cause.message : "删除失败，请稍后重试",
      });
      return false;
    } finally {
      setDeletingId(null);
    }
  }

  async function handleFileSelect(
    fileList: FileList | null,
    group: MaterialPhotoGroup | null = null,
    groupMax: number | null = null,
  ) {
    if (!fileList || uploading || locked) return;
    setUploadError(null);

    const totalRemaining = maxPhotos - photos.length;
    if (totalRemaining <= 0) {
      setToast({ type: "error", text: `最多上传 ${maxPhotos} 张照片，请先删除旧照片` });
      return;
    }

    let remaining = totalRemaining;
    if (group && groupMax !== null) {
      const usedInGroup = photos.filter((photo) => photoGroupOf(photo.id) === group).length;
      const groupRemaining = Math.max(0, groupMax - usedInGroup);
      if (groupRemaining <= 0) {
        setToast({
          type: "error",
          text: `这一章最多上传 ${groupMax} 张照片，请先删除旧照片或调整章节`,
        });
        return;
      }
      remaining = Math.min(remaining, groupRemaining);
    }

    const picked = Array.from(fileList);
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    const supported = picked.filter(
      (file) => !file.type || allowedTypes.has(file.type.toLowerCase()),
    );
    const skipped = picked.length - supported.length;
    const candidates = supported.slice(0, remaining);

    if (skipped > 0) {
      setUploadError(`已跳过 ${skipped} 个不支持的文件，仅支持 JPG / PNG / WebP 照片。`);
    }
    if (picked.length > remaining) {
      setToast({
        type: "error",
        text:
          group && groupMax !== null
            ? `这一章最多 ${groupMax} 张，本次已选择前 ${remaining} 张`
            : `最多上传 ${maxPhotos} 张，本次已选择前 ${remaining} 张`,
      });
    }
    if (candidates.length === 0) return;

    setUploading(true);
    let successCount = 0;
    const uploadedIds: string[] = [];

    for (let index = 0; index < candidates.length; index += 1) {
      const file = candidates[index];
      if (!file) continue;
      if (photos.length + successCount >= maxPhotos) break;
      setUploadProgress({ current: index + 1, total: candidates.length });

      const body = new FormData();
      body.append("file", file);
      try {
        const data = await apiRequest<{ asset: PublicMaterialPhoto }>(
          `/api/public/material/${token}/assets`,
          { method: "POST", body, timeoutMs: 120_000 },
        );
        setPhotos((prev) => [...prev, data.asset]);
        if (group) {
          setPhotoMeta((prev) => ({
            ...prev,
            [data.asset.id]: {
              ...(prev[data.asset.id] ?? emptyPhotoMeta()),
              group,
            },
          }));
        }
        uploadedIds.push(data.asset.id);
        successCount += 1;
      } catch (cause) {
        const message =
          cause instanceof ApiError ? cause.message : "照片上传失败，请检查网络后重试";
        setUploadError(`${file.name}：${message}`);
        break;
      }
    }

    setUploading(false);
    setUploadProgress(null);
    if ((group === "opening" || group === "proposalOpening") && !coverPhotoId && uploadedIds[0]) {
      setCoverPhotoId(uploadedIds[0]);
    }
    if (successCount > 0) {
      setToast({ type: "ok", text: `已上传 ${successCount} 张照片` });
    }
  }

  async function handleDeletePhoto(photo: PublicMaterialPhoto) {
    if (deletingId || uploading || locked) return;
    if (typeof window !== "undefined" && !window.confirm("确定删除这张照片吗？")) return;
    const deleted = await deletePhotoAsset(photo);
    if (deleted) setToast({ type: "ok", text: "照片已删除" });
  }

  function movePhotoInGroup(photoId: string, group: MaterialPhotoGroup | "", direction: -1 | 1) {
    if (locked) return;
    const groupPhotos = photos.filter((photo) => photoGroupOf(photo.id) === group);
    const position = groupPhotos.findIndex((photo) => photo.id === photoId);
    const neighbour = groupPhotos[position + direction];
    if (position < 0 || !neighbour) return;
    const from = photos.findIndex((photo) => photo.id === photoId);
    const to = photos.findIndex((photo) => photo.id === neighbour.id);
    if (from < 0 || to < 0) return;
    setPhotos((prev) => {
      if (from >= prev.length || to >= prev.length) return prev;
      const next = [...prev];
      const temp = next[from];
      const other = next[to];
      if (!temp || !other) return prev;
      next[from] = other;
      next[to] = temp;
      return next;
    });
  }


  function scrollToFirstError(errorMap: Record<string, string | undefined>) {
    const keys = Object.keys(errorMap).filter((key) => Boolean(errorMap[key]));
    if (keys.length === 0) return;

    window.setTimeout(() => {
      const candidates: HTMLElement[] = [];
      for (const key of keys) {
        let target: HTMLElement | null = null;
        if (key === "timeline" || key.startsWith("timeline.")) {
          const rowMatch = key.match(/^timeline\.(\d+)/);
          const row = rowMatch
            ? document.querySelector<HTMLElement>(
                `[data-timeline-index="${rowMatch[1]}"]`,
              )
            : document.querySelector<HTMLElement>('[data-field-key="timeline"]');
          target = row?.querySelector<HTMLElement>("input, textarea, select") ?? row ?? null;
        } else if (
          key === "photoIds" ||
          key === "coverPhotoId" ||
          key.startsWith("photosMeta") ||
          key.startsWith("heartbeatMomentsItems") ||
          key.startsWith("preparationStories")
        ) {
          const group = key.startsWith("heartbeatMomentsItems")
            ? "proposalMoments"
            : key.startsWith("preparationStories")
              ? "proposalPreparation"
              : null;
          const section = group
            ? document.querySelector<HTMLElement>(`[data-photo-section="${group}"]`)
            : null;
          target =
            section ??
            document.querySelector<HTMLElement>("[data-photo-section]") ??
            document.querySelector<HTMLElement>('[data-field-key="photoIds"]');
        } else {
          const field = document.querySelector<HTMLElement>(
            `[data-field-key="${typeof CSS !== "undefined" && CSS.escape ? CSS.escape(key) : key}"]`,
          );
          target =
            field?.querySelector<HTMLElement>("input, textarea, select") ??
            field ??
            document.getElementById(`collect-${key}`);
        }
        if (target) candidates.push(target);
      }
      if (candidates.length === 0) return;
      candidates.sort((a, b) => {
        if (a === b) return 0;
        return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
      const first = candidates[0];
      if (!first) return;
      const reduceMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      first.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      if (
        first instanceof HTMLInputElement ||
        first instanceof HTMLTextAreaElement ||
        first instanceof HTMLSelectElement
      ) {
        first.focus({ preventScroll: true });
      }
    }, 60);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || uploading) return;

    // 重要时刻可以单独上传照片，但提交时每条带照片的重要时刻都必须有事件标题，否则无法对应时间轴
    const photoRowWithoutTitle = form.timeline.find(
      (row) => Boolean(timelinePhotoMap[row.key]) && !row.title.trim(),
    );
    if (photoRowWithoutTitle) {
      const message = "请为上传了照片的重要时刻填写事件标题";
      setErrors({ timeline: message });
      setFormError("请先补全标红的信息");
      setSuccessText(null);
      setToast({ type: "error", text: message });
      window.setTimeout(() => {
        const input = document.querySelector<HTMLInputElement>(
          `#timeline-${photoRowWithoutTitle.key}-title`,
        );
        if (!input) return;
        input.scrollIntoView({ behavior: "smooth", block: "center" });
        input.focus({ preventScroll: true });
      }, 60);
      return;
    }

    const payload = buildSubmissionPayload(
      formKey,
      form,
      photos,
      photoMeta,
      coverPhotoId,
      timelinePhotoMap,
    );
    const validation = validateMaterialSubmission(formKey, payload);
    if (!validation.success) {
      setErrors(validation.fieldErrors);
      setFormError(validation.message);
      setSuccessText(null);
      setToast({ type: "error", text: "请先补全标红的信息" });
      scrollToFirstError(validation.fieldErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError(null);
    setSuccessText(null);

    try {
      const data = await apiRequest<{ collection: PublicMaterialCollection }>(
        `/api/public/material/${token}`,
        {
          method: "POST",
          json: validation.data,
          timeoutMs: 30_000,
        },
      );
      const wasSubmitted = state === "SUBMITTED";
      setState(data.collection.state);
      setPhotos(data.collection.photos);
      setSubmittedAt(data.collection.submittedAt);
      if (data.collection.data) {
        const nextForm = formFromData(data.collection.data);
        setForm(nextForm);
        setPhotoMeta(photoMetaFromData(data.collection.data));
        setTimelinePhotoMap(
          timelinePhotoMapFromData(nextForm.timeline, data.collection.photos, data.collection.data),
        );
        setCoverPhotoId(data.collection.data.coverPhotoId ?? "");
      }
      setSuccessText("资料已提交，感谢你的用心！");
      setToast({ type: "ok", text: wasSubmitted ? "修改已保存" : "已提交成功" });
    } catch (cause) {
      if (cause instanceof ApiError) {
        const fieldMap = fieldErrors(cause);
        if (Object.keys(fieldMap).length > 0) {
          setErrors(fieldMap);
          scrollToFirstError(fieldMap);
        }
        setFormError(fieldMap["photoIds"] ?? cause.message);
      } else {
        setFormError("提交失败，请稍后重试");
      }
      setToast({ type: "error", text: "提交失败，请查看提示后重试" });
    } finally {
      setSubmitting(false);
    }
  }

  function getDefaultCopyText(key: string): string | undefined {
    const templateText =
      initial.defaultCopy?.[key as keyof NonNullable<PublicMaterialCollection["defaultCopy"]>];
    if (!templateText) return undefined;
    return templateText
      .replaceAll("{recipient}", form.recipientName.trim() || "你")
      .replaceAll("{sender}", form.senderName.trim() || "我");
  }

  function renderTextField(field: MaterialFieldDefinition): ReactNode {
    const key = field.key as TextFieldKey;
    const id = `collect-${key}`;
    const error = errors[key];
    const defaultCopyText = getDefaultCopyText(key);
    const defaultCopyAction = defaultCopyText ? (
      <button
        type="button"
        onClick={() => updateField(key, defaultCopyText)}
        disabled={locked}
        className="border-rose/30 text-rose-deep hover:border-rose/60 inline-flex items-center rounded-full border bg-white/85 px-3 py-1 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-50"
      >
        点我使用默认文案
      </button>
    ) : undefined;

    if (field.type === "music") {
      const tracks = bgmTracksForTheme(formKey);
      return (
        <FormField
          id={id}
          label={field.label}
          required={field.required}
          hint={field.hint}
          error={error}
        >
          <div className="space-y-3">
            <div className="flex items-stretch gap-2">
              <select
                id={id}
                className={`${fieldInputClass} min-w-0 flex-1`}
                value={form.musicKey}
                onChange={(event) => handleMusicChange(event.target.value)}
                disabled={locked}
              >
                <option value="">不使用背景音乐（默认）</option>
                {tracks.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.title}
                  </option>
                ))}
              </select>
              {form.musicKey ? (
                <button
                  type="button"
                  onClick={togglePreview}
                  disabled={locked}
                  className="border-rose/35 text-rose-deep hover:border-rose/60 inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-xl border bg-white/90 px-3.5 text-xs font-medium transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {previewPlaying ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {previewPlaying ? "暂停试听" : "试听"}
                </button>
              ) : null}
            </div>

            {form.musicKey ? (
              <audio
                ref={previewAudioRef}
                src={bgmPublicUrl(form.musicKey)}
                preload="none"
                onPause={() => setPreviewPlaying(false)}
                onPlay={() => setPreviewPlaying(true)}
                onEnded={() => setPreviewPlaying(false)}
                onError={() => {
                  setPreviewPlaying(false);
                  setPreviewFailed(true);
                }}
              />
            ) : null}
            {previewFailed ? (
              <p className="text-rose-deep text-[11px]">试听加载失败，请稍后再试。</p>
            ) : null}

            {form.musicKey ? (
            <div>
              <p className="text-ink text-xs font-medium">
                背景音乐图标样式
                <span className="text-muted ml-1.5 font-normal">
                  （选择音乐后默认使用方案 A，可自行切换）
                </span>
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {BGM_ICON_STYLE_OPTIONS.map((option) => {
                  const active = form.musicStyle === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => updateField("musicStyle", option.value)}
                      disabled={locked}
                      aria-pressed={active}
                      className={`flex flex-col gap-1.5 rounded-2xl border p-3 text-left transition ${
                        active
                          ? "border-rose bg-rose-soft/50 ring-rose/35 ring-1"
                          : "border-ink/10 hover:border-rose/35 bg-white/70"
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      <span className="flex items-center gap-2 text-[#8f5a4d]">
                        <span className="border-ink/10 grid h-9 w-9 place-items-center rounded-full border bg-white">
                          <MusicStyleIcon style={option.value} playing={false} />
                        </span>
                        <span className="text-muted text-[10px]">→</span>
                        <span className="border-ink/10 grid h-9 w-9 place-items-center rounded-full border bg-white">
                          <MusicStyleIcon style={option.value} playing />
                        </span>
                      </span>
                      <span className="text-ink mt-0.5 text-xs font-medium">
                        方案 {option.value} · {option.label}
                      </span>
                      <span className="text-muted text-[10px] leading-4">
                        {option.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            ) : null}
          </div>
        </FormField>
      );
    }

    if (field.type === "textarea") {
      const rows = key === "extraNote" ? 3 : 5;
      return (
        <FormField
          id={id}
          label={field.label}
          required={field.required}
          hint={field.hint}
          error={error}
          action={defaultCopyAction}
        >
          <textarea
            id={id}
            className={fieldTextareaClass}
            value={form[key]}
            onChange={(event) => updateField(key, event.target.value)}
            maxLength={field.maxLength}
            rows={rows}
            placeholder={field.placeholder}
            disabled={locked}
          />
        </FormField>
      );
    }

    if (field.type === "date") {
      return (
        <FormField
          id={id}
          label={field.label}
          required={field.required}
          hint={field.hint}
          error={error}
          action={defaultCopyAction}
        >
          <input
            id={id}
            type="date"
            className={fieldInputClass}
            value={form[key]}
            onChange={(event) => updateField(key, event.target.value)}
            disabled={locked}
          />
        </FormField>
      );
    }

    return (
      <FormField
        id={id}
        label={field.label}
        required={field.required}
        hint={field.hint}
        error={error}
        action={defaultCopyAction}
      >
        <input
          id={id}
          className={fieldInputClass}
          value={form[key]}
          onChange={(event) => updateField(key, event.target.value)}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
          autoComplete={key === "yourName" ? "name" : undefined}
          disabled={locked}
        />
      </FormField>
    );
  }

  function renderTimelineField(field: MaterialFieldDefinition): ReactNode {
    const fieldError = errors["timeline"];
    return (
      <FormField
        id="collect-timeline"
        label={field.label}
        hint={field.hint}
        error={fieldError}
      >
        <div className="space-y-3">
          {form.timeline.length === 0 ? (
            <div className="border-line bg-paper-deep/30 text-muted rounded-2xl border border-dashed px-4 py-4 text-center text-xs leading-6">
              还没有添加重要时刻。可以先留空，或点击下方按钮添加。
            </div>
          ) : null}

          {form.timeline.map((row, rowIndex) => {
            const activeIndex = activeTimeline.findIndex((item) => item.key === row.key);
            const prefix = activeIndex >= 0 ? `timeline.${activeIndex}` : null;
            const dateError = prefix ? errors[`${prefix}.date`] : undefined;
            const titleError = prefix ? errors[`${prefix}.title`] : undefined;
            const descriptionError = prefix ? errors[`${prefix}.description`] : undefined;
            const rowId = `timeline-${row.key}`;
            const rowPhotoId = timelinePhotoMap[row.key];
            const rowPhoto = rowPhotoId
              ? photos.find((photo) => photo.id === rowPhotoId)
              : undefined;
            const rowPhotoDeleting = Boolean(rowPhoto && deletingId === rowPhoto.id);
            const rowPhotoUploading = uploadingTimelineRow === row.key;

            return (
              <div
                key={row.key}
                data-timeline-index={activeIndex >= 0 ? activeIndex : rowIndex}
                className="border-line bg-[#fdfbf9] rounded-2xl border p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-ink text-xs font-medium">
                    重要时刻 {activeIndex >= 0 ? activeIndex + 1 : rowIndex + 1}
                  </p>
                  <button
                    type="button"
                    onClick={() => void removeTimelineRow(row.key)}
                    disabled={locked || uploading || Boolean(deletingId)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-full px-2.5 text-xs text-[#9b3b3b] transition-colors hover:bg-[#fdf3f3] disabled:opacity-50"
                    aria-label="删除这个重要时刻"
                  >
                    <Trash2 aria-hidden className="h-3.5 w-3.5" />
                    删除
                  </button>
                </div>

                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor={`${rowId}-date`} className={smallLabelClass}>
                      日期（可选）
                    </label>
                    <input
                      id={`${rowId}-date`}
                      type="date"
                      className={fieldInputClass}
                      value={row.date}
                      onChange={(event) =>
                        updateTimelineRow(row.key, { date: event.target.value })
                      }
                      disabled={locked}
                    />
                    {dateError ? (
                      <p role="alert" className="text-xs text-[#9b3b3b]">
                        {dateError}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor={`${rowId}-title`} className={smallLabelClass}>
                        事件标题 <span className="text-rose-deep">*</span>
                      </label>
                      {(() => {
                        const text = getDefaultCopyText(`timelineTitle${rowIndex}`);
                        return text ? (
                          <button
                            type="button"
                            onClick={() => updateTimelineRow(row.key, { title: text })}
                            disabled={locked}
                            className="border-rose/30 text-rose-deep hover:border-rose/60 inline-flex items-center rounded-full border bg-white/85 px-3 py-1 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            点我使用默认文案
                          </button>
                        ) : null;
                      })()}
                    </div>
                    <input
                      id={`${rowId}-title`}
                      className={fieldInputClass}
                      value={row.title}
                      onChange={(event) =>
                        updateTimelineRow(row.key, { title: event.target.value })
                      }
                      maxLength={40}
                      placeholder="如：第一次一起看海"
                      disabled={locked}
                    />
                    {titleError ? (
                      <p role="alert" className="text-xs text-[#9b3b3b]">
                        {titleError}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor={`${rowId}-description`} className={smallLabelClass}>
                        补充描述（可选）
                      </label>
                      {(() => {
                        const text = getDefaultCopyText(`timelineDescription${rowIndex}`);
                        return text ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateTimelineRow(row.key, { description: text })
                            }
                            disabled={locked}
                            className="border-rose/30 text-rose-deep hover:border-rose/60 inline-flex items-center rounded-full border bg-white/85 px-3 py-1 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            点我使用默认文案
                          </button>
                        ) : null;
                      })()}
                    </div>
                    <textarea
                      id={`${rowId}-description`}
                      className={`${fieldTextareaClass} min-h-20`}
                      value={row.description}
                      onChange={(event) =>
                        updateTimelineRow(row.key, { description: event.target.value })
                      }
                      maxLength={160}
                      rows={2}
                      placeholder="如：那天的风很大，我们沿着海边走了很久……"
                      disabled={locked}
                    />
                    {descriptionError ? (
                      <p role="alert" className="text-xs text-[#9b3b3b]">
                        {descriptionError}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="border-line mt-4 border-t pt-4">
                  <p className={smallLabelClass}>这个重要时刻的照片（可选）</p>
                  {rowPhoto ? (
                    <div className="mt-2.5 flex gap-3">
                      <div className="border-line bg-paper-deep relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border">
                        <button
                          type="button"
                          onClick={() =>
                            openPhotoViewer(
                              [rowPhoto],
                              0,
                              `重要时刻 ${activeIndex >= 0 ? activeIndex + 1 : rowIndex + 1} 的照片`,
                            )
                          }
                          aria-label="全屏查看这个重要时刻的照片"
                          className="block h-full w-full cursor-zoom-in"
                        >
                          <Image
                            src={rowPhoto.url}
                            alt={`重要时刻 ${activeIndex >= 0 ? activeIndex + 1 : rowIndex + 1} 的照片`}
                            width={160}
                            height={160}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <PhotoZoomHint />
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-muted text-[11px]">已上传，会显示在这个重要时刻里</p>
                          <button
                            type="button"
                            onClick={() => void handleDeletePhoto(rowPhoto)}
                            disabled={rowPhotoDeleting || uploading || locked}
                            className="inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-xs text-[#9b3b3b] transition-colors hover:bg-[#fdf3f3] disabled:opacity-50"
                          >
                            {rowPhotoDeleting ? (
                              <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 aria-hidden className="h-3.5 w-3.5" />
                            )}
                            删除照片
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label
                      className={
                        uploading || locked
                          ? "border-line bg-paper text-muted mt-2.5 inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-full border px-5 text-xs opacity-70"
                          : "border-rose/45 bg-white text-rose-deep hover:border-rose hover:bg-rose-soft/45 mt-2.5 inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-5 text-xs transition-colors"
                      }
                    >
                      {rowPhotoUploading ? (
                        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                      ) : (
                        <UploadCloud aria-hidden className="h-4 w-4" />
                      )}
                      {confirmed ? "资料已确认，未上传照片" : rowPhotoUploading ? "上传中…" : "上传这个重要时刻的照片"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={uploading || locked}
                        onChange={(event) => {
                          void handleTimelinePhotoUpload(row.key, event.target.files);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={addTimelineRow}
            disabled={locked || form.timeline.length >= MATERIAL_TIMELINE_MAX}
            className="border-rose/40 text-rose-deep hover:border-rose hover:bg-rose-soft/35 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden className="h-4 w-4" />
            {form.timeline.length >= MATERIAL_TIMELINE_MAX
              ? `最多添加 ${MATERIAL_TIMELINE_MAX} 个重要时刻`
              : "添加一个重要时刻"}
          </button>
        </div>
      </FormField>
    );
  }

  function renderLovePhotoCards(
    groupPhotos: PublicMaterialPhoto[],
    group: MaterialPhotoGroup | "",
  ) {
    if (groupPhotos.length === 0) return null;
    // 首页开场、初次相遇、恋爱纪念日只上传照片，不收集照片配文
    const showPhotoMeta =
      group !== "opening" && group !== "meeting" && group !== "anniversary";
    return (
      <>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {groupPhotos.map((photo, index) => {
            const deleting = deletingId === photo.id;
            return (
              <li key={photo.id} className="border-line overflow-hidden rounded-2xl border bg-white">
                <div className="bg-paper-deep relative aspect-square overflow-hidden">
                  <button
                    type="button"
                    onClick={() => openPhotoViewer(groupPhotos, index, "已上传照片")}
                    aria-label={`全屏查看已上传照片 ${index + 1}`}
                    className="block h-full w-full cursor-zoom-in"
                  >
                    <Image
                      src={photo.url}
                      alt={`已上传照片 ${index + 1}`}
                      width={400}
                      height={400}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/50 px-2 py-0.5 text-[11px] text-white">
                    {index + 1}
                  </span>
                  {coverPhotoId === photo.id ? (
                    <span className="bg-rose-deep pointer-events-none absolute top-2 right-2 rounded-full px-2 py-0.5 text-[11px] text-white">
                      封面
                    </span>
                  ) : null}
                  <PhotoZoomHint />
                </div>
                <div className="flex items-center justify-between gap-1 p-1.5">
                  <button
                    type="button"
                    aria-label={`照片 ${index + 1} 前移`}
                    disabled={index === 0 || uploading || locked}
                    onClick={() => movePhotoInGroup(photo.id, group, -1)}
                    className="text-ink-soft hover:bg-paper-deep grid h-11 w-11 place-items-center rounded-xl transition-colors disabled:opacity-30"
                  >
                    <ChevronLeft aria-hidden className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`删除照片 ${index + 1}`}
                    disabled={deleting || uploading || locked}
                    onClick={() => void handleDeletePhoto(photo)}
                    className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl text-xs text-[#9b3b3b] transition-colors hover:bg-[#fdf3f3] disabled:opacity-50"
                  >
                    {deleting ? (
                      <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 aria-hidden className="h-3.5 w-3.5" />
                    )}
                    删除
                  </button>
                  <button
                    type="button"
                    aria-label={`照片 ${index + 1} 后移`}
                    disabled={index === groupPhotos.length - 1 || uploading || locked}
                    onClick={() => movePhotoInGroup(photo.id, group, 1)}
                    className="text-ink-soft hover:bg-paper-deep grid h-11 w-11 place-items-center rounded-xl transition-colors disabled:opacity-30"
                  >
                    <ChevronRight aria-hidden className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {showPhotoMeta ? (
          <div className="mt-4 space-y-2.5">
            {groupPhotos.map((photo, index) => {
              const meta = photoMeta[photo.id] ?? emptyPhotoMeta();
              const isCover = coverPhotoId === photo.id;
              const effectiveGroup = meta.group || "";
              return (
                <details
                  key={photo.id}
                  className="border-line rounded-2xl border bg-white px-4 py-3"
                >
                  <summary className="text-ink-soft flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium">
                    <span className="min-w-0 truncate">
                      第 {index + 1} 张
                      {meta.caption ? ` · ${meta.caption}` : ""}
                      {isCover ? " · 首屏封面" : ""}
                    </span>
                    <span className="text-muted shrink-0 text-[11px]">展开补充</span>
                  </summary>
                  <div className="mt-3 space-y-4">
                    {/* 历史未分组的旧照片仍需选择一次所属章节；正常从各章节上传的照片只补充配文 */}
                    {group === "" ? (
                      <div className="space-y-1.5">
                        <label htmlFor={`photo-group-${photo.id}`} className={smallLabelClass}>
                          所属章节
                        </label>
                        <select
                          id={`photo-group-${photo.id}`}
                          className={`${fieldInputClass} text-sm`}
                          value={effectiveGroup}
                          onChange={(event) =>
                            updatePhotoMeta(photo.id, {
                              group: event.target.value as MaterialPhotoGroup | "",
                            })
                          }
                          disabled={locked}
                        >
                          <option value="">请选择所属章节</option>
                          {definition.sections
                            .map((section) => section.photo?.group)
                            .filter(
                              (groupOption, index, list): groupOption is MaterialPhotoGroup =>
                                Boolean(groupOption) && list.indexOf(groupOption) === index,
                            )
                            .map((groupOption) => (
                              <option key={groupOption} value={groupOption}>
                                {MATERIAL_PHOTO_GROUP_LABELS[groupOption]}
                              </option>
                            ))}
                        </select>
                      </div>
                    ) : null}

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor={`photo-caption-${photo.id}`} className={smallLabelClass}>
                          照片配文（可选，最多 30 个汉字）
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            updatePhotoMeta(photo.id, {
                              caption: randomLoveQuote(formKey, meta.caption),
                            })
                          }
                          disabled={locked}
                          className="border-rose/30 text-rose-deep hover:border-rose/60 inline-flex items-center rounded-full border bg-white/85 px-3 py-1 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          随机一句情话
                        </button>
                      </div>
                      <input
                        id={`photo-caption-${photo.id}`}
                        className={`${fieldInputClass} text-sm`}
                        value={meta.caption}
                        maxLength={30}
                        placeholder="如：第一次一起看海"
                        onChange={(event) =>
                          updatePhotoMeta(photo.id, { caption: event.target.value })
                        }
                        disabled={locked}
                      />
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        ) : null}
      </>
    );
  }

  function renderLovePhotoChapter(
    photo: MaterialSectionPhotoConfig,
    isFirstPhotoChapter: boolean,
  ) {
    const groupPhotos = photos.filter((item) => photoGroupOf(item.id) === photo.group);
    const ungroupedPhotos = isFirstPhotoChapter
      ? photos.filter((item) => !photoGroupOf(item.id))
      : [];
    const reachedGroup = groupPhotos.length >= photo.max;
    const reachedTotal = photos.length >= maxPhotos;
    const blocked = uploading || locked || reachedGroup || reachedTotal;
    const buttonLabel = confirmed
      ? "资料已确认，照片不可修改"
      : uploading
        ? "上传中…"
        : reachedGroup
          ? `已达 ${photo.max} 张上限`
          : reachedTotal
            ? `已达 ${maxPhotos} 张总上限`
            : groupPhotos.length > 0
              ? "继续添加照片"
              : "选择照片";

    return (
      <div
        data-photo-section={photo.group}
        className="border-rose/20 bg-paper-deep/25 rounded-2xl border border-dashed p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-ink-soft text-sm font-medium">
            本章节照片（{groupPhotos.length}/{photo.max}）
          </p>
          <span className="text-muted text-[11px]">
            {photo.max === 1 ? "最多上传 1 张" : "建议至少 1 张，非必填"}
          </span>
        </div>
        <p className="text-muted mt-1.5 text-xs leading-6">{photo.hint}</p>

        <label
          className={
            blocked
              ? "border-line bg-paper text-muted mt-4 inline-flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-full border px-6 text-sm opacity-70"
              : "border-rose/45 bg-white text-rose-deep hover:border-rose hover:bg-rose-soft/45 mt-4 inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border px-6 text-sm transition-colors"
          }
        >
          {uploading ? (
            <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
          ) : (
            <UploadCloud aria-hidden className="h-4 w-4" />
          )}
          {buttonLabel}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={blocked}
            onChange={(event) => {
              void handleFileSelect(event.target.files, photo.group, photo.max);
              event.target.value = "";
            }}
          />
        </label>

        {uploading && uploadProgress ? (
          <p className="text-muted mt-2 text-xs">
            正在上传第 {uploadProgress.current} / {uploadProgress.total} 张…
          </p>
        ) : null}
        <p className="text-muted mt-2 text-[11px] leading-5">
          支持 JPG / PNG / WebP，单张超过 5MB 会自动压缩。
        </p>

        {renderLovePhotoCards(groupPhotos, photo.group)}

        {groupPhotos.length === 0 &&
        ungroupedPhotos.length === 0 &&
        formKey !== "PROPOSAL" &&
        photo.group !== "meeting" ? (
          <p className="bg-paper-deep/35 text-muted mt-4 rounded-xl px-4 py-3 text-center text-xs">
            这一章还没有上传照片，留空则网页中不会展示这一章，建议上传。
          </p>
        ) : null}

        {ungroupedPhotos.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-[#e6d3c4] bg-[#fffaf5] p-3.5">
            <p className="text-ink-soft text-xs font-medium">
              历史照片未选择章节（{ungroupedPhotos.length} 张）
            </p>
            <p className="text-muted mt-1 text-[11px] leading-5">
              这些照片来自之前的资料，还没有对应到 8 个章节。请展开后选择所属章节，选好后会自动移到对应章节。
            </p>
            {renderLovePhotoCards(ungroupedPhotos, "")}
          </div>
        ) : null}
      </div>
    );
  }

  function renderProposalPhotoStoryChapter(
    photo: MaterialSectionPhotoConfig,
    config: {
      noun: string;
      kind: string;
      items: string[];
      defaultKey: string;
      updateItem: (index: number, value: string) => void;
      emptyHint: string;
      maxLength: number;
    },
  ) {
    const groupPhotos = photos.filter((item) => photoGroupOf(item.id) === photo.group);
    const reachedGroup = groupPhotos.length >= photo.max;
    const reachedTotal = photos.length >= maxPhotos;
    const blocked = uploading || locked || reachedGroup || reachedTotal;
    const buttonLabel = confirmed
      ? "资料已确认，照片不可修改"
      : uploading
        ? "上传中…"
        : reachedGroup
          ? `已达 ${photo.max} 张上限`
          : reachedTotal
            ? `已达 ${maxPhotos} 张总上限`
            : groupPhotos.length > 0
              ? "继续添加照片"
              : "选择照片";

    return (
      <div
        data-photo-section={photo.group}
        className="border-rose/20 bg-paper-deep/25 rounded-2xl border border-dashed p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-ink-soft text-sm font-medium">
            本章节照片（{groupPhotos.length}/{photo.max}）
          </p>
          <span className="text-muted text-[11px]">
            {photo.max === 1 ? "最多上传 1 张" : "建议至少 1 张，非必填"}
          </span>
        </div>
        <p className="text-muted mt-1.5 text-xs leading-6">{photo.hint}</p>

        {groupPhotos.length > 0 ? (
          <div className="mt-5 space-y-4">
            {groupPhotos.map((item, index) => {
              const text = config.items[index] ?? "";
              const defaultText = getDefaultCopyText(`${config.defaultKey}${index}`);
              const deleting = deletingId === item.id;
              return (
                <div
                  key={item.id}
                  className="border-line rounded-2xl border bg-white p-3.5 sm:p-4"
                >
                  <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
                    <div>
                      <div className="bg-paper-deep relative aspect-square overflow-hidden rounded-xl">
                        <button
                          type="button"
                          onClick={() =>
                            openPhotoViewer(groupPhotos, index, `${config.noun}照片`)
                          }
                          aria-label={`全屏查看${config.noun}照片 ${index + 1}`}
                          className="block h-full w-full cursor-zoom-in"
                        >
                          <Image
                            src={item.url}
                            alt={`${config.noun}照片 ${index + 1}`}
                            width={400}
                            height={400}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/50 px-2 py-0.5 text-[11px] text-white">
                          {index + 1}
                        </span>
                        <PhotoZoomHint />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-1">
                        <button
                          type="button"
                          aria-label={`${config.noun}照片 ${index + 1} 前移`}
                          disabled={index === 0 || uploading || locked}
                          onClick={() => movePhotoInGroup(item.id, photo.group, -1)}
                          className="text-ink-soft hover:bg-paper-deep grid h-10 w-10 place-items-center rounded-xl transition-colors disabled:opacity-30"
                        >
                          <ChevronLeft aria-hidden className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`删除${config.noun}照片 ${index + 1}`}
                          disabled={deleting || uploading || locked}
                          onClick={() => void handleDeletePhoto(item)}
                          className="inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl text-xs text-[#9b3b3b] transition-colors hover:bg-[#fdf3f3] disabled:opacity-50"
                        >
                          {deleting ? (
                            <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 aria-hidden className="h-3.5 w-3.5" />
                          )}
                          删除
                        </button>
                        <button
                          type="button"
                          aria-label={`${config.noun}照片 ${index + 1} 后移`}
                          disabled={index === groupPhotos.length - 1 || uploading || locked}
                          onClick={() => movePhotoInGroup(item.id, photo.group, 1)}
                          className="text-ink-soft hover:bg-paper-deep grid h-10 w-10 place-items-center rounded-xl transition-colors disabled:opacity-30"
                        >
                          <ChevronRight aria-hidden className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor={`proposal-story-${item.id}`}
                          className={smallLabelClass}
                        >
                          第 {index + 1} 张照片的{config.kind}（可选）
                        </label>
                        {defaultText ? (
                          <button
                            type="button"
                            onClick={() => config.updateItem(index, defaultText)}
                            disabled={locked}
                            className="border-rose/30 text-rose-deep hover:border-rose/60 inline-flex items-center rounded-full border bg-white/85 px-3 py-1 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            点我使用默认文案
                          </button>
                        ) : null}
                      </div>
                      <textarea
                        id={`proposal-story-${item.id}`}
                        className={`${fieldTextareaClass} min-h-28`}
                        value={text}
                        maxLength={config.maxLength}
                        rows={4}
                        placeholder={`写下这张照片对应的${config.kind}……`}
                        onChange={(event) =>
                          config.updateItem(index, event.target.value)
                        }
                        disabled={locked}
                      />
                      <p className="text-muted text-[11px] leading-5">
                        这段文案会和第 {index + 1} 张照片对应展示在网页中。
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="border-line bg-paper-deep/35 text-muted mt-4 rounded-xl border border-dashed px-4 py-3 text-center text-xs leading-6">
            {config.emptyHint}
          </p>
        )}

        <div className="mt-5">
          <label
            className={
              blocked
                ? "border-line bg-paper text-muted inline-flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-full border px-6 text-sm opacity-70"
                : "border-rose/45 bg-white text-rose-deep hover:border-rose hover:bg-rose-soft/45 inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border px-6 text-sm transition-colors"
            }
          >
            {uploading ? (
              <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
            ) : (
              <UploadCloud aria-hidden className="h-4 w-4" />
            )}
            {buttonLabel}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              disabled={blocked}
              onChange={(event) => {
                void handleFileSelect(event.target.files, photo.group, photo.max);
                event.target.value = "";
              }}
            />
          </label>

          {uploading && uploadProgress ? (
            <p className="text-muted mt-2 text-xs">
              正在上传第 {uploadProgress.current} / {uploadProgress.total} 张…
            </p>
          ) : null}
          <p className="text-muted mt-2 text-[11px] leading-5">
            支持 JPG / PNG / WebP，单张超过 5MB 会自动压缩。
          </p>
        </div>

      </div>
    );
  }

  function renderProposalMomentsChapter(photo: MaterialSectionPhotoConfig) {
    return renderProposalPhotoStoryChapter(photo, {
      noun: "心动瞬间",
      kind: "心动文案",
      items: form.heartbeatMomentsItems,
      defaultKey: "heartbeatMomentsItem",
      updateItem: updateHeartbeatMoment,
      emptyHint: "上传心动瞬间照片后，这里会为每张照片单独显示文案输入框。",
      maxLength: 240,
    });
  }

  function renderProposalPreparationChapter(photo: MaterialSectionPhotoConfig) {
    return renderProposalPhotoStoryChapter(photo, {
      noun: "告白准备",
      kind: "告白故事",
      items: form.preparationStories,
      defaultKey: "preparationStory",
      updateItem: updatePreparationStory,
      emptyHint: "上传告白准备照片后，这里会为每张照片单独显示告白故事输入框。",
      maxLength: 500,
    });
  }

  return (
    <div className="bg-paper text-ink min-h-dvh">
      <Toast toast={toast} />

      <header className="border-line/80 bg-paper/90 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-5">
          <span className="font-serif text-lg tracking-[0.18em]">时屿</span>
          <span className="text-rose-deep flex items-center gap-1.5 text-[11px] tracking-[0.18em]">
            <Heart aria-hidden className="h-3.5 w-3.5" />
            {definition.themeLabel} · {confirmed ? "资料已确认" : "资料收集"}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-5 pt-8 pb-[calc(8.5rem+env(safe-area-inset-bottom))]">
        <div className="mb-7">
          <p className="text-rose-deep text-[11px] tracking-[0.32em]">
            SHIYU · {formKey === "PROPOSAL" ? "A CONFESSION FOR YOU" : "FOR YOUR STORY"}
          </p>
          <h1 className="text-ink mt-3 font-serif text-[2rem] leading-tight sm:text-[2.3rem]">
            你好{initial.customerName ? `，${initial.customerName}` : ""}
          </h1>
          <p className="text-ink-soft mt-3 text-sm leading-7">{definition.description}</p>
          {definition.sections.some((section) => section.overview) ? (
            <div className="border-line/80 bg-paper-deep/40 mt-5 rounded-2xl border px-4 py-4">
              <p className="text-ink text-xs font-medium tracking-[0.12em]">
                网页的 {definition.sections.length} 个章节
              </p>
              <ol className="mt-3 space-y-2.5">
                {definition.sections.map((section) => (
                  <li key={section.key} className="flex gap-3 text-xs leading-6">
                    <span className="text-rose-deep mt-0.5 shrink-0 font-serif text-[11px] tabular-nums">
                      {section.step}
                    </span>
                    <p className="text-ink-soft">
                      <span className="text-ink font-medium">{section.title}</span>
                      ：{section.overview}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          <span className="border-rose/25 bg-rose-soft/40 text-rose-deep mt-4 inline-flex items-center rounded-full border px-3 py-1 text-[11px]">
            {definition.title}
          </span>
        </div>

        {confirmed ? (
          <div className="border-rose/25 bg-rose-soft/40 text-rose-deep mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm">
            <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-xs leading-6">
              资料已确认，下方为你提交的完整资料。如需修改内容或更换照片，请联系商家重新开放修改。
            </p>
          </div>
        ) : successText ? (
          <div
            role="status"
            className="mb-5 flex items-start gap-3 rounded-2xl border border-[#cfe0ca] bg-[#f4f9f2] px-4 py-3.5 text-sm text-[#2f5e3a]"
          >
            <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">{successText}</p>
              <p className="mt-0.5 text-xs leading-5 text-[#3d6b47]">
                如需补充或修改，可以继续编辑后再次提交；商家确认后才会锁定。
              </p>
            </div>
          </div>
        ) : state === "SUBMITTED" ? (
          <div className="border-line bg-paper-deep/50 text-ink-soft mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm">
            <CheckCircle2 aria-hidden className="text-rose-deep mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-xs leading-6">
              {submittedAt
                ? `你已于 ${formatDateTime(submittedAt)} 提交过资料。`
                : "你已经提交过资料。"}
              在商家确认之前仍可继续修改，改好后重新提交即可。
            </p>
          </div>
        ) : null}

        {formError ? (
          <div
            role="alert"
            className="mb-5 rounded-2xl border border-[#e6c3c3] bg-[#fdf3f3] px-4 py-3 text-sm text-[#9b3b3b]"
          >
            {formError}
          </div>
        ) : null}

        {uploadError ? (
          <div
            role="alert"
            className="mb-5 rounded-2xl border border-[#e6c3c3] bg-[#fdf3f3] px-4 py-3 text-sm text-[#9b3b3b]"
          >
            {uploadError}
          </div>
        ) : null}

        <form id="material-collect-form" onSubmit={handleSubmit} noValidate className="space-y-5">
          {definition.sections.map((section, sectionIndex) => {
            const isFirstPhotoChapter =
              Boolean(section.photo) &&
              definition.sections.findIndex((item) => Boolean(item.photo)) === sectionIndex;
            // 恋爱表白的「心动瞬间」改为每张照片下方单独填写文案，不再展示单个合并输入框
            const visibleFields =
              formKey === "PROPOSAL"
                ? section.fields.filter(
                    (field) => field.key !== "heartbeatMoments" && field.key !== "preparation",
                  )
                : section.fields;
            const isProposalMoments =
              formKey === "PROPOSAL" && section.photo?.group === "proposalMoments";
            const isProposalPreparation =
              formKey === "PROPOSAL" && section.photo?.group === "proposalPreparation";
            return (
              <SectionCard
                key={section.key}
                step={section.step}
                title={section.title}
                hint={section.hint}
              >
                {visibleFields.length > 0 ? (
                  <div className="grid gap-5 sm:grid-cols-2">
                    {visibleFields.map((field) => (
                      <div key={field.key} className={field.halfWidth ? "" : "sm:col-span-2"}>
                        {field.type === "timeline"
                          ? renderTimelineField(field)
                          : renderTextField(field)}
                      </div>
                    ))}
                  </div>
                ) : null}
                {section.photo && section.photo.group !== "milestone" ? (
                  <div
                    className={visibleFields.length > 0 ? "border-line mt-6 border-t pt-5" : ""}
                  >
                    {isProposalMoments ? (
                      renderProposalMomentsChapter(section.photo)
                    ) : isProposalPreparation ? (
                      renderProposalPreparationChapter(section.photo)
                    ) : (
                      renderLovePhotoChapter(section.photo, isFirstPhotoChapter)
                    )}
                  </div>
                ) : null}
              </SectionCard>
            );
          })}

          <div className="text-muted flex items-start justify-center gap-2 px-1 pb-2 text-xs leading-6">
            <ShieldCheck aria-hidden className="text-rose-deep/75 mt-1 h-3.5 w-3.5 shrink-0" />
            <p>
              你填写的内容和照片仅用于制作你的专属网页，不会公开展示。提交后，在商家确认前都可以重新打开本链接修改。
            </p>
          </div>
        </form>

        {submittedAt && (state === "SUBMITTED" || state === "CONFIRMED") ? (
          <section className="border-rose/25 bg-rose-soft/35 mt-6 rounded-2xl border px-4 py-4 sm:px-5">
            <div className="flex items-start gap-3">
              <span className="bg-rose-soft text-rose-deep grid h-9 w-9 shrink-0 place-items-center rounded-full">
                <Eye aria-hidden className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-ink text-sm font-medium">想看看自己的网页效果？</p>
                <p className="text-muted mt-1 text-xs leading-6">
                  可以先用当前手机预览；预览仅当前设备可见，不会自动发布。正式上线仍需商家在后台确认发布。
                </p>
                <a
                  href={MATERIAL_PREVIEW_PATH}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-rose-deep hover:bg-rose mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-medium text-white transition-colors sm:w-auto"
                >
                  预览我的网页
                  <ExternalLink aria-hidden className="h-4 w-4" />
                </a>
              </div>
            </div>
          </section>
        ) : null}
      </main>

      <div className="border-line/80 bg-paper/95 fixed inset-x-0 bottom-0 z-30 border-t px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto max-w-xl">
          <button
            type="submit"
            form="material-collect-form"
            disabled={locked || uploading}
            className="bg-rose-deep hover:bg-rose inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-base font-medium text-white shadow-[0_14px_30px_rgba(150,80,90,0.22)] transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 aria-hidden className="h-5 w-5 animate-spin" />
            ) : (
              <Send aria-hidden className="h-4 w-4" />
            )}
            {confirmed
              ? "资料已确认"
              : submitting
                ? "正在提交…"
                : state === "SUBMITTED"
                  ? "保存修改并重新提交"
                  : "确认无误，提交资料"}
          </button>
        </div>
      </div>

      {photoViewer ? (
        <MaterialPhotoViewer
          items={photoViewer.items}
          index={photoViewer.index}
          onIndexChange={(nextIndex) =>
            setPhotoViewer((prev) => (prev ? { ...prev, index: nextIndex } : prev))
          }
          onClose={() => setPhotoViewer(null)}
        />
      ) : null}
    </div>
  );
}