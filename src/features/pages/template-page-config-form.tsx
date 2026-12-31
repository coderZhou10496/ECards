"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { RefreshCw, Save } from "lucide-react";
import { ApiError, apiRequest, fieldErrors } from "@/lib/api-client";
import { Toast } from "@/components/ui/toast";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import { AnniversaryTargetField } from "@/features/orders/anniversary-target-field";
import { normalizeAnniversaryTarget } from "@/lib/anniversary-target";
import type { PageDetail } from "@/types/api";
import type { AnniversaryConfig } from "@/features/anniversary/anniversary-config";
import type { CinematicAnniversaryConfig } from "@/features/cinematic-anniversary/cinematic-config";
import type { ConfessionPageConfig } from "@/features/confession/confession-config";
import type { LetterConfessionConfig } from "@/features/letter-confession/letter-config";

type EditableConfig =
  | AnniversaryConfig
  | CinematicAnniversaryConfig
  | ConfessionPageConfig
  | LetterConfessionConfig;

/** 后台配置预览：把公开素材地址改写为当前登录管理员可访问的受控地址 */
const PreviewAssetSrcContext = createContext<(src: string) => string>((src) => src);

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function splitParagraphs(text: string): string[] {
  // 只按空行分段，保留段落内的单换行
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function Field({
  label,
  value,
  onChange,
  textarea,
  type = "text",
  hint,
  placeholder,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  textarea?: boolean;
  type?: string;
  hint?: string;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <div className={textarea ? "sm:col-span-2" : undefined}>
      <label className={labelClass}>{label}</label>
      {textarea ? (
        <textarea
          className={`${inputClass} mt-1.5 min-h-[96px] leading-6`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
        />
      ) : (
        <input
          type={type}
          className={`${inputClass} mt-1.5`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
        />
      )}
      {hint ? <p className="text-muted mt-1 text-[11px] leading-5">{hint}</p> : null}
    </div>
  );
}

/**
 * 四套新版模板的配置编辑器：
 * - 网页创建时已经按客户资料自动生成完整配置，这里负责编辑核心文案与基础信息；
 * - 点击「重新从客户资料生成」可按订单最新资料覆盖配置（照片排版也会一并刷新）。
 */
export function TemplatePageConfigForm({ page }: { page: PageDetail }) {
  const router = useRouter();
  const templateCode = page.template.code;
  const [title, setTitle] = useState(page.title);
  const [config, setConfig] = useState<EditableConfig>(() => clone(page.config as EditableConfig));
  const [submitting, setSubmitting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!toast || toast.type !== "ok") return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const imageCount = page.assets.filter((asset) => asset.kind === "IMAGE").length;
  const isLove = templateCode === "love-v4" || templateCode === "love-v5";
  const isCinematic = templateCode === "love-v5";
  const isConfessionV1 = templateCode === "confession-v1";
  const isLetterV2 = templateCode === "confession-v2";
  const assetContentUrls = new Map(page.assets.map((asset) => [asset.id, asset.contentUrl]));
  const resolvePreviewAssetSrc = (src: string) => {
    const match = src.match(/\/api\/public\/love\/[^/]+\/assets\/([a-z0-9]+)/);
    if (!match?.[1]) return src;
    return assetContentUrls.get(match[1]) ?? src;
  };

  function patchConfig(mutator: (draft: EditableConfig) => void) {
    setConfig((prev) => {
      const next = clone(prev);
      mutator(next);
      return next;
    });
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setErrors({});
    setSubmitting(true);
    try {
      const data = await apiRequest<{ page: PageDetail }>(`/api/admin/pages/${page.id}`, {
        method: "PATCH",
        json: { title: title.trim(), config },
      });
      setTitle(data.page.title);
      setConfig(clone(data.page.config as EditableConfig));
      setToast({ type: "ok", text: "网页配置已保存" });
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        const details = fieldErrors(error.details);
        setErrors(details);
        setToast({ type: "error", text: details.title ?? details.config ?? error.message });
      } else {
        setToast({ type: "error", text: "保存失败，请稍后重试" });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegenerate() {
    if (regenerating) return;
    const confirmed = window.confirm(
      "将使用订单已提交的客户资料重新生成整份网页配置，当前手动修改过的文案会被覆盖。确定继续吗？",
    );
    if (!confirmed) return;
    setRegenerating(true);
    setErrors({});
    try {
      const data = await apiRequest<{ page: PageDetail }>(
        `/api/admin/pages/${page.id}/regenerate`,
        { method: "POST" },
      );
      setTitle(data.page.title);
      setConfig(clone(data.page.config as EditableConfig));
      setToast({ type: "ok", text: "已根据客户资料重新生成网页配置" });
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        setToast({ type: "error", text: error.message });
      } else {
        setToast({ type: "error", text: "重新生成失败，请稍后重试" });
      }
    } finally {
      setRegenerating(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="border-line space-y-5 rounded-2xl border bg-white p-5">
      <Toast toast={toast} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-ink font-serif text-base">网页配置</h2>
          <p className="text-muted mt-1 text-xs leading-6">
            当前模板已根据客户资料自动生成；保存后会立即影响预览与已发布网页。
            已关联 {imageCount} 张客户照片，照片分组与排版可在「重新从客户资料生成」时刷新。
          </p>
        </div>
        <button
          type="button"
          onClick={handleRegenerate}
          disabled={regenerating || submitting}
          className={`${secondaryButtonClass} inline-flex shrink-0 items-center justify-center gap-1.5 text-xs`}
        >
          <RefreshCw aria-hidden className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
          {regenerating ? "重新生成中…" : "重新从客户资料生成"}
        </button>
      </div>

      <div>
        <label htmlFor="page-record-title" className={labelClass}>
          网页标题（后台列表与分享标题）
        </label>
        <input
          id="page-record-title"
          className={`${inputClass} mt-1.5`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          disabled={submitting}
        />
        {errors.title ? <p className="text-rose-deep mt-1 text-xs">{errors.title}</p> : null}
      </div>

      <PreviewAssetSrcContext.Provider value={resolvePreviewAssetSrc}>
        {isLove ? (
          <LoveEditor
            config={config as AnniversaryConfig}
            isCinematic={isCinematic}
            disabled={submitting || regenerating}
            onChange={patchConfig}
          />
        ) : null}
        {isConfessionV1 ? (
          <ConfessionEditor
            config={config as ConfessionPageConfig}
            disabled={submitting || regenerating}
            onChange={patchConfig}
          />
        ) : null}
        {isLetterV2 ? (
          <LetterEditor
            config={config as LetterConfessionConfig}
            disabled={submitting || regenerating}
            onChange={patchConfig}
          />
        ) : null}
      </PreviewAssetSrcContext.Provider>

      {Object.keys(errors).length > 0 ? (
        <p className="text-rose-deep rounded-xl bg-[#fbeee8] px-3 py-2 text-xs leading-6">
          {Object.values(errors)[0]}
        </p>
      ) : null}

      <div className="sticky bottom-3 z-30 mt-2 rounded-2xl border border-[#e8dcd2] bg-white/95 px-4 py-3 shadow-[0_12px_40px_-12px_rgba(81,70,61,0.4)] backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted text-[11px] leading-5">
            提示：修改后先点「保存配置」，再点上方「预览客户页」确认效果。
          </p>
          <button
            type="submit"
            disabled={submitting || regenerating}
            className={`${primaryButtonClass} inline-flex items-center justify-center gap-1.5 shadow-sm`}
          >
            <Save aria-hidden className="h-4 w-4" />
            {submitting ? "保存中…" : "保存配置"}
          </button>
        </div>
      </div>
    </form>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className="text-ink-soft flex items-start gap-2 text-xs leading-6">
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 shrink-0 accent-[#9c6157]"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
      />
      <span>
        <span className="text-ink font-medium">{label}</span>
        {hint ? <span className="text-muted block text-[11px] leading-5">{hint}</span> : null}
      </span>
    </label>
  );
}

function ImageField({
  label,
  src,
  shown,
  onToggle,
  disabled,
  hint,
}: {
  label: string;
  src: string;
  shown: boolean;
  onToggle: (checked: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const resolvePreviewSrc = useContext(PreviewAssetSrcContext);
  const previewSrc = resolvePreviewSrc(src);
  const hasImage = Boolean(previewSrc.trim());
  return (
    <div className="border-line/70 flex items-center gap-3 rounded-xl border bg-white/80 p-3">
      {hasImage ? (
        <Image
          src={previewSrc}
          alt=""
          width={64}
          height={64}
          unoptimized
          className="border-line h-16 w-16 shrink-0 rounded-lg border object-cover"
        />
      ) : (
        <div className="border-line bg-paper-deep/50 text-muted grid h-16 w-16 shrink-0 place-items-center rounded-lg border text-center text-[10px] leading-4">
          暂无
          <br />
          图片
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-ink text-xs font-medium">{label}</p>
        {hint ? <p className="text-muted mt-0.5 text-[11px] leading-5">{hint}</p> : null}
        <p className="text-muted mt-0.5 truncate text-[11px]" title={hasImage ? previewSrc : undefined}>
          {hasImage ? previewSrc : "客户未上传或暂未配置图片"}
        </p>
        <div className="mt-1.5">
          <ToggleField
            label="展示这张图片"
            checked={hasImage && shown}
            onChange={onToggle}
            disabled={disabled || !hasImage}
          />
        </div>
      </div>
    </div>
  );
}

function MomentPairEditor({
  index,
  image,
  text,
  disabled,
  onTextChange,
  kind = "心动文案",
}: {
  index: number;
  image: { src: string; alt?: string };
  text: string;
  disabled?: boolean;
  onTextChange: (value: string) => void;
  kind?: string;
}) {
  const resolvePreviewSrc = useContext(PreviewAssetSrcContext);
  const previewSrc = resolvePreviewSrc(image.src);
  return (
    <div className="border-line/70 space-y-3 rounded-xl border bg-white/80 p-3.5">
      <p className="text-ink text-xs font-medium">
        第 {index + 1} 张照片与{kind}
      </p>
      <div className="grid gap-3 sm:grid-cols-[112px_minmax(0,1fr)]">
        <div>
          <Image
            src={previewSrc}
            alt={image.alt ?? ""}
            width={160}
            height={160}
            unoptimized
            className="border-line aspect-square w-full max-w-[112px] rounded-xl border object-cover"
          />
        </div>
        <Field
          label={`第 ${index + 1} 张照片的${kind}`}
          textarea
          hint="段落之间用空行分隔。"
          value={text}
          disabled={disabled}
          onChange={onTextChange}
        />
      </div>
    </div>
  );
}

function LoveChapter({
  step,
  title,
  hint,
  children,
}: {
  step: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-line/80 bg-paper-deep/25 rounded-xl border p-4">
      <div className="flex items-baseline gap-2.5">
        <span className="text-rose-deep font-serif text-xs tabular-nums">{step}</span>
        <h3 className="text-ink text-sm font-medium">{title}</h3>
      </div>
      {hint ? <p className="text-muted mt-1.5 text-[11px] leading-5">{hint}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function ItemCard({
  eyebrow,
  enabled,
  onToggleEnabled,
  disabled,
  children,
}: {
  eyebrow: string;
  enabled: boolean;
  onToggleEnabled: (checked: boolean) => void;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="border-line/70 space-y-3 rounded-xl border bg-white/75 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-ink text-xs font-medium">{eyebrow}</span>
        <ToggleField
          label="展示"
          checked={enabled}
          onChange={onToggleEnabled}
          disabled={disabled}
        />
      </div>
      {children}
    </div>
  );
}

function EmptyChapterHint({ text }: { text: string }) {
  return (
    <p className="border-line/70 text-muted rounded-xl border border-dashed px-3 py-3 text-xs leading-6">
      {text}
    </p>
  );
}

function LoveEditor({
  config,
  isCinematic,
  disabled,
  onChange,
}: {
  config: AnniversaryConfig;
  isCinematic: boolean;
  disabled: boolean;
  onChange: (mutator: (draft: EditableConfig) => void) => void;
}) {
  const cinematic = isCinematic ? (config as unknown as CinematicAnniversaryConfig) : null;
  const letter = config.letter;
  const letterClosing = letter.closing ?? "";

  const updatePhotoItem = (
    group: "daily" | "dating" | "travel",
    index: number,
    patch: Partial<{
      caption: string;
      enabled: boolean;
      showImage: boolean;
      location: string;
      date: string;
    }>,
  ) => {
    onChange((draft) => {
      const next = draft as AnniversaryConfig;
      const items = next[group].items as unknown as Array<{
        caption: string;
        enabled?: boolean;
        showImage?: boolean;
        location?: string;
        date?: string;
      }>;
      const item = items[index];
      if (!item) return;
      if (patch.caption !== undefined) item.caption = patch.caption;
      if (patch.enabled !== undefined) item.enabled = patch.enabled;
      if (patch.showImage !== undefined) item.showImage = patch.showImage;
      if (patch.location !== undefined) item.location = patch.location;
      if (patch.date !== undefined) item.date = patch.date;
    });
  };

  const updateMilestoneItem = (
    index: number,
    patch: Partial<{
      title: string;
      date: string;
      description: string;
      enabled: boolean;
      showImage: boolean;
    }>,
  ) => {
    onChange((draft) => {
      const item = isCinematic
        ? (draft as unknown as CinematicAnniversaryConfig).milestones.items[index]
        : (draft as AnniversaryConfig).dates.items[index];
      if (!item) return;
      if (patch.title !== undefined) item.title = patch.title;
      if (patch.date !== undefined) item.date = patch.date;
      if (patch.description !== undefined) item.description = patch.description;
      if (patch.enabled !== undefined) item.enabled = patch.enabled;
      if (patch.showImage !== undefined) item.showImage = patch.showImage;
    });
  };

  const updateMilestoneMeta = (field: "title" | "intro" | "chapterMark" | "closing", value: string) => {
    onChange((draft) => {
      if (isCinematic) {
        const target = (draft as unknown as CinematicAnniversaryConfig).milestones;
        if (field === "closing") target.closing = value;
        else target[field] = value;
      } else {
        const target = (draft as AnniversaryConfig).dates;
        if (field === "chapterMark") target.chapterMark = value;
        else if (field === "title") target.title = value;
        else if (field === "intro") target.intro = value;
      }
    });
  };

  const milestoneItems: Array<{
    image: string;
    title: string;
    date?: string;
    description: string;
    enabled?: boolean;
    showImage?: boolean;
  }> = isCinematic ? (cinematic?.milestones.items ?? []) : config.dates.items;
  const milestoneTitle = isCinematic ? (cinematic?.milestones.title ?? "") : config.dates.title;
  const milestoneIntro = isCinematic ? (cinematic?.milestones.intro ?? "") : config.dates.intro;

  const renderPhotoItems = (group: "daily" | "dating") => {
    const items = config[group].items;
    if (items.length === 0) {
      return (
        <EmptyChapterHint
          text={
            group === "daily"
              ? "当前没有可展示的日常照片；客户在资料收集页上传后，可点击「重新从客户资料生成」刷新照片，再在这里调整配文。"
              : "当前没有可展示的约会照片；客户在资料收集页上传后，可点击「重新从客户资料生成」刷新照片，再在这里调整配文。"
          }
        />
      );
    }
    return (
      <div className="space-y-3">
        {items.map((item, index) => (
          <ItemCard
            key={`${group}-${index}`}
            eyebrow={`照片 ${index + 1}`}
            enabled={item.enabled !== false}
            onToggleEnabled={(checked) => updatePhotoItem(group, index, { enabled: checked })}
            disabled={disabled}
          >
            <ImageField
              label={`${group === "daily" ? "日常" : "约会"}照片 ${index + 1}`}
              src={item.image}
              shown={item.showImage !== false}
              disabled={disabled}
              onToggle={(checked) => updatePhotoItem(group, index, { showImage: checked })}
            />
            <Field
              label="照片配文"
              value={item.caption}
              placeholder="留空则该照片下方不显示配文"
              disabled={disabled}
              onChange={(value) => updatePhotoItem(group, index, { caption: value })}
            />
          </ItemCard>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <LoveChapter
        step="01"
        title="首页开场"
        hint="首屏展示的姓名、恋爱日期、纪念日目标、标题与按钮文案。"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="网页里你的名字"
            value={config.couple.maleName}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).couple.maleName = value;
              })
            }
          />
          <Field
            label="网页里 TA 的名字"
            value={config.couple.femaleName}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).couple.femaleName = value;
              })
            }
          />
          <Field
            label="在一起纪念日"
            type="date"
            value={config.couple.relationshipStartDate}
            hint="用于在纪念日章节计算恋爱天数与周年日期。"
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).couple.relationshipStartDate = value;
              })
            }
          />
          <AnniversaryTargetField
            value={normalizeAnniversaryTarget(config.anniversaryTarget)}
            onChange={(next) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).anniversaryTarget = next;
              })
            }
            disabled={disabled}
            idPrefix="page-anniversary"
            label="网页展示的纪念日"
          />
          <Field
            label="网页首屏标题"
            value={config.page.title}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).page.title = value;
              })
            }
          />
          <Field
            label="网页首屏副标题"
            value={config.page.subtitle}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).page.subtitle = value;
              })
            }
          />
          {isCinematic ? (
            <>
              <Field
                label="首屏顶部小字"
                value={cinematic?.hero.eyebrow ?? ""}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).hero.eyebrow = value;
                  })
                }
              />
              <Field
                label="首屏标签"
                value={cinematic?.hero.privateLabel ?? ""}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).hero.privateLabel = value;
                  })
                }
              />
              <Field
                label="首屏底部说明"
                value={cinematic?.hero.footerNote ?? ""}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).hero.footerNote = value;
                  })
                }
              />
              <Field
                label="主题强调色"
                value={cinematic?.page.accentColor ?? ""}
                placeholder="#C9A875"
                hint="支持 #RRGGBB 色值；修改后按钮、线条与高亮色会同步变化。"
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).page.accentColor =
                      value.trim() || "#C9A875";
                  })
                }
              />
            </>
          ) : (
            <Field
              label="首屏顶部小字"
              value={config.hero.brandLine ?? "SHIYU · 时屿 · 恋爱纪念册"}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as AnniversaryConfig).hero.brandLine = value;
                })
              }
            />
          )}
          <Field
            label="首屏按钮文案"
            value={config.hero.buttonText}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).hero.buttonText = value;
              })
            }
          />
          <Field
            label="页面顶部提示条（选填）"
            value={config.page.showcaseBadge ?? ""}
            placeholder="留空则不显示"
            hint="用于模板示例或预览提示，正式交付通常留空。"
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).page.showcaseBadge = value;
              })
            }
          />
        </div>
        <ImageField
          label="首页封面图"
          src={config.hero.image}
          shown={config.hero.showImage !== false}
          disabled={disabled}
          hint="关闭后首屏仍保留标题与按钮，只展示深色背景。"
          onToggle={(checked) =>
            onChange((draft) => {
              (draft as AnniversaryConfig).hero.showImage = checked;
            })
          }
        />
      </LoveChapter>

      <LoveChapter step="02" title="初次相遇" hint="相遇日期、相遇故事以及章节标题文案。">
        <ToggleField
          label="展示「初次相遇」章节"
          checked={config.meeting.enabled}
          hint="关闭后网页将隐藏整个章节。"
          disabled={disabled}
          onChange={(checked) =>
            onChange((draft) => {
              (draft as AnniversaryConfig).meeting.enabled = checked;
            })
          }
        />
        <ImageField
          label="初次相遇图片"
          src={config.meeting.image}
          shown={config.meeting.showImage !== false}
          disabled={disabled}
          hint="关闭后本章仍保留标题、故事和日期，只隐藏照片。"
          onToggle={(checked) =>
            onChange((draft) => {
              (draft as AnniversaryConfig).meeting.showImage = checked;
            })
          }
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="初次相遇日期（可选）"
            type="date"
            value={config.couple.firstMeetingDate ?? ""}
            hint="留空时网页不显示相遇日期。"
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).couple.firstMeetingDate = value;
                if (isCinematic) {
                  (draft as unknown as CinematicAnniversaryConfig).meeting.date = value;
                }
              })
            }
          />
          {isCinematic ? (
            <>
              <Field
                label="章节顶部小字"
                value={cinematic?.meeting.chapterMark ?? ""}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).meeting.chapterMark = value;
                  })
                }
              />
              <Field
                label="相遇章节旁白"
                value={cinematic?.meeting.auxiliaryLine ?? ""}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).meeting.auxiliaryLine = value;
                  })
                }
              />
            </>
          ) : (
            <>
              <Field
                label="章节顶部小字"
                value={config.meeting.chapterMark ?? "CHAPTER 02 · FIRST MEETING"}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as AnniversaryConfig).meeting.chapterMark = value;
                  })
                }
              />
              <Field
                label="章节标题"
                value={config.meeting.sectionTitle ?? "关于相遇 · 故事从那一天开始"}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as AnniversaryConfig).meeting.sectionTitle = value;
                  })
                }
              />
            </>
          )}
          <Field
            label="照片下方标签"
            value={config.meeting.tag}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).meeting.tag = value;
              })
            }
          />
          <Field
            label="相遇主标题"
            value={config.meeting.title}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).meeting.title = value;
              })
            }
          />
          <Field
            label="相遇故事"
            textarea
            value={config.meeting.story ?? ""}
            placeholder="客户在资料收集页填写的相遇故事会生成到这里。"
            hint="留空时网页会使用下方「默认相遇故事」；修改这里会覆盖客户填写的故事。"
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).meeting.story = value;
              })
            }
          />
          <Field
            label="默认相遇故事"
            textarea
            value={config.meeting.defaultBody.join("\n\n")}
            hint="「相遇故事」留空时展示；段落之间用空行分隔。"
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).meeting.defaultBody = splitParagraphs(value);
              })
            }
          />
        </div>
      </LoveChapter>

      <LoveChapter step="03" title="平凡日常" hint="章节标题、引言以及每张日常照片的配文。">
        <div className="grid gap-4 sm:grid-cols-2">
          {isCinematic ? (
            <Field
              label="章节顶部小字"
              value={cinematic?.daily.chapterMark ?? ""}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as unknown as CinematicAnniversaryConfig).daily.chapterMark = value;
                })
              }
            />
          ) : (
            <Field
              label="章节顶部小字"
              value={config.daily.chapterMark ?? "CHAPTER 03 · DAILY MOMENTS"}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as AnniversaryConfig).daily.chapterMark = value;
                })
              }
            />
          )}
          <Field
            label="章节标题"
            value={config.daily.title}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).daily.title = value;
              })
            }
          />
          <Field
            label="章节引言"
            textarea
            value={config.daily.intro}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).daily.intro = value;
              })
            }
          />
        </div>
        {renderPhotoItems("daily")}
      </LoveChapter>

      <LoveChapter step="04" title="浪漫约会" hint="章节标题、引言、滑动提示以及每张约会照片的配文。">
        <div className="grid gap-4 sm:grid-cols-2">
          {isCinematic ? (
            <Field
              label="章节顶部小字"
              value={cinematic?.dating.chapterMark ?? ""}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as unknown as CinematicAnniversaryConfig).dating.chapterMark = value;
                })
              }
            />
          ) : (
            <Field
              label="章节顶部小字"
              value={config.dating.chapterMark ?? "CHAPTER 04 · DATES"}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as AnniversaryConfig).dating.chapterMark = value;
                })
              }
            />
          )}
          <Field
            label="章节标题"
            value={config.dating.title}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).dating.title = value;
              })
            }
          />
          <Field
            label="章节引言"
            textarea
            value={config.dating.intro}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).dating.intro = value;
              })
            }
          />
          {!isCinematic ? (
            <Field
              label="手机端滑动提示"
              value={config.dating.swipeHint ?? "← 左右滑动，收下每一次心动 →"}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as AnniversaryConfig).dating.swipeHint = value;
                })
              }
            />
          ) : null}
        </div>
        {renderPhotoItems("dating")}
      </LoveChapter>

      <LoveChapter step="05" title="一起旅行" hint="章节标题、引言以及每张旅行照片的配文、地点和日期。">
        <div className="grid gap-4 sm:grid-cols-2">
          {isCinematic ? (
            <Field
              label="章节顶部小字"
              value={cinematic?.travel.chapterMark ?? ""}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as unknown as CinematicAnniversaryConfig).travel.chapterMark = value;
                })
              }
            />
          ) : (
            <Field
              label="章节顶部小字"
              value={config.travel.chapterMark ?? "CHAPTER 05 · TRAVEL"}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as AnniversaryConfig).travel.chapterMark = value;
                })
              }
            />
          )}
          <Field
            label="章节标题"
            value={config.travel.title}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).travel.title = value;
              })
            }
          />
          <Field
            label="章节引言"
            textarea
            value={config.travel.intro}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).travel.intro = value;
              })
            }
          />
        </div>
        {config.travel.items.length === 0 ? (
          <EmptyChapterHint text="当前没有可展示的旅行照片；客户上传后点击「重新从客户资料生成」刷新照片，再在这里调整配文、地点和日期。" />
        ) : (
          <div className="space-y-3">
            {config.travel.items.map((item, index) => (
              <ItemCard
                key={`travel-${index}`}
                eyebrow={`旅行照片 ${index + 1}`}
                enabled={item.enabled !== false}
                onToggleEnabled={(checked) => updatePhotoItem("travel", index, { enabled: checked })}
                disabled={disabled}
              >
                <ImageField
                  label={`旅行照片 ${index + 1}`}
                  src={item.image}
                  shown={item.showImage !== false}
                  disabled={disabled}
                  onToggle={(checked) => updatePhotoItem("travel", index, { showImage: checked })}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="照片配文"
                    value={item.caption}
                    placeholder="留空则不显示配文"
                    disabled={disabled}
                    onChange={(value) => updatePhotoItem("travel", index, { caption: value })}
                  />
                  <Field
                    label="地点（选填）"
                    value={item.location ?? ""}
                    placeholder="如：杭州 · 西湖"
                    disabled={disabled}
                    onChange={(value) => updatePhotoItem("travel", index, { location: value })}
                  />
                  <Field
                    label="日期（选填）"
                    type="date"
                    value={item.date ?? ""}
                    disabled={disabled}
                    onChange={(value) => updatePhotoItem("travel", index, { date: value })}
                  />
                </div>
              </ItemCard>
            ))}
          </div>
        )}
      </LoveChapter>

      <LoveChapter
        step="06"
        title="重要时刻"
        hint="客户填写的重要时刻与照片会生成到这里，可逐条修改标题、日期、描述和展示状态。"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {isCinematic ? (
            <>
              <Field
                label="章节顶部小字"
                value={cinematic?.milestones.chapterMark ?? ""}
                disabled={disabled}
                onChange={(value) => updateMilestoneMeta("chapterMark", value)}
              />
              <Field
                label="章节标题"
                value={milestoneTitle}
                disabled={disabled}
                onChange={(value) => updateMilestoneMeta("title", value)}
              />
              <Field
                label="章节引言"
                textarea
                value={milestoneIntro}
                disabled={disabled}
                onChange={(value) => updateMilestoneMeta("intro", value)}
              />
              <Field
                label="章节结尾文案"
                textarea
                value={cinematic?.milestones.closing ?? ""}
                disabled={disabled}
                onChange={(value) => updateMilestoneMeta("closing", value)}
              />
            </>
          ) : (
            <>
              <Field
                label="章节顶部小字"
                value={config.dates.chapterMark ?? "CHAPTER 06 · SPECIAL DAYS"}
                disabled={disabled}
                onChange={(value) => updateMilestoneMeta("chapterMark", value)}
              />
              <Field
                label="章节标题"
                value={milestoneTitle}
                disabled={disabled}
                onChange={(value) => updateMilestoneMeta("title", value)}
              />
              <Field
                label="章节引言"
                textarea
                value={milestoneIntro}
                disabled={disabled}
                onChange={(value) => updateMilestoneMeta("intro", value)}
              />
            </>
          )}
        </div>
        {milestoneItems.length === 0 ? (
          <EmptyChapterHint text="当前没有重要时刻内容；客户在资料收集页填写后会生成到这里，也可点击「重新从客户资料生成」刷新。" />
        ) : (
          <div className="space-y-3">
            {milestoneItems.map((item, index) => (
              <ItemCard
                key={`milestone-${index}`}
                eyebrow={`重要时刻 ${index + 1}`}
                enabled={item.enabled !== false}
                onToggleEnabled={(checked) => updateMilestoneItem(index, { enabled: checked })}
                disabled={disabled}
              >
                <ImageField
                  label={`重要时刻 ${index + 1} 图片`}
                  src={item.image}
                  shown={item.showImage !== false}
                  disabled={disabled}
                  onToggle={(checked) => updateMilestoneItem(index, { showImage: checked })}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="标题"
                    value={item.title}
                    placeholder="如：第一次一起旅行"
                    disabled={disabled}
                    onChange={(value) => updateMilestoneItem(index, { title: value })}
                  />
                  <Field
                    label="日期（选填）"
                    type="date"
                    value={item.date ?? ""}
                    disabled={disabled}
                    onChange={(value) => updateMilestoneItem(index, { date: value })}
                  />
                  <Field
                    label="描述（选填）"
                    textarea
                    value={item.description ?? ""}
                    disabled={disabled}
                    onChange={(value) => updateMilestoneItem(index, { description: value })}
                  />
                </div>
              </ItemCard>
            ))}
          </div>
        )}
      </LoveChapter>

      <LoveChapter step="07" title="恋爱纪念日" hint="周年章节的标题与正文文案。">
        <div className="grid gap-4 sm:grid-cols-2">
          {isCinematic ? (
            <Field
              label="章节顶部小字"
              value={cinematic?.anniversary.chapterMark ?? ""}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as unknown as CinematicAnniversaryConfig).anniversary.chapterMark = value;
                })
              }
            />
          ) : (
            <Field
              label="章节顶部小字"
              value={config.anniversary.chapterMark ?? "CHAPTER 07 · OUR ANNIVERSARY"}
              disabled={disabled}
              onChange={(value) =>
                onChange((draft) => {
                  (draft as AnniversaryConfig).anniversary.chapterMark = value;
                })
              }
            />
          )}
          <Field
            label="章节标题"
            value={config.anniversary.title}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).anniversary.title = value;
              })
            }
          />
          <Field
            label="纪念日正文"
            textarea
            value={config.anniversary.body}
            hint="段落之间用空行分隔；客户资料中的名字、日期与故事会生成到这里，可直接修改。"
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).anniversary.body = value;
              })
            }
          />
          <Field
            label="纪念日主图说明"
            value={config.anniversary.mainCaption ?? "恋爱周年纪念日 · 每一年都重新心动"}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).anniversary.mainCaption = value;
              })
            }
          />
          <Field
            label="纪念日辅图说明"
            value={config.anniversary.secondaryCaption ?? "纪念日交换礼物 · 心意藏在细节里"}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).anniversary.secondaryCaption = value;
              })
            }
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <ImageField
            label="纪念日主图"
            src={config.anniversary.mainImage}
            shown={config.anniversary.showMainImage !== false}
            disabled={disabled}
            onToggle={(checked) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).anniversary.showMainImage = checked;
              })
            }
          />
          <ImageField
            label="纪念日辅图"
            src={config.anniversary.secondaryImage}
            shown={config.anniversary.showSecondaryImage !== false}
            disabled={disabled}
            onToggle={(checked) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).anniversary.showSecondaryImage = checked;
              })
            }
          />
        </div>
      </LoveChapter>

      <LoveChapter step="08" title="写给你的信" hint="信封、信件正文、署名与结尾祝福文案。">
        <ToggleField
          label="展示「写给你的信」章节"
          checked={config.letter.enabled}
          hint="默认开启；客户未填写信件正文时使用模板默认信件文案。"
          disabled={disabled}
          onChange={(checked) =>
            onChange((draft) => {
              (draft as AnniversaryConfig).letter.enabled = checked;
            })
          }
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {isCinematic ? (
            <>
              <Field
                label="章节顶部小字"
                value={cinematic?.letter.chapterMark ?? ""}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).letter.chapterMark = value;
                  })
                }
              />
              <Field
                label="章节标题"
                value={config.letter.title}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as AnniversaryConfig).letter.title = value;
                  })
                }
              />
              <Field
                label="章节引言"
                value={cinematic?.letter.intro ?? ""}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).letter.intro = value;
                  })
                }
              />
            </>
          ) : (
            <>
              <Field
                label="章节顶部小字"
                value={config.letter.chapterMark ?? "CHAPTER 08 · LOVE LETTER"}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as AnniversaryConfig).letter.chapterMark = value;
                  })
                }
              />
              <Field
                label="章节标题"
                value={config.letter.title}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as AnniversaryConfig).letter.title = value;
                  })
                }
              />
              <Field
                label="信封展开提示文案"
                value={config.letter.openingText ?? "正在慢慢打开这封信…"}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as AnniversaryConfig).letter.openingText = value;
                  })
                }
              />
              <Field
                label="再看一遍按钮文案"
                value={config.letter.reopenText ?? "再看一遍"}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as AnniversaryConfig).letter.reopenText = value;
                  })
                }
              />
              <Field
                label="回到顶部按钮文案"
                value={config.letter.backToTopText ?? "回到顶部"}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as AnniversaryConfig).letter.backToTopText = value;
                  })
                }
              />
            </>
          )}
          {isCinematic ? (
            <>
              <Field
                label="信封展开提示文案"
                value={cinematic?.letter.openingText ?? "正在展开这封信…"}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).letter.openingText = value;
                  })
                }
              />
              <Field
                label="再看一遍按钮文案"
                value={cinematic?.letter.replayText ?? "再看一遍"}
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).letter.replayText = value;
                  })
                }
              />
              <Field
                label="重看提示文案"
                textarea
                value={
                  cinematic?.letter.replayHint ??
                  "点击「再看一遍」回到页面顶部，重新观看这部电影"
                }
                disabled={disabled}
                onChange={(value) =>
                  onChange((draft) => {
                    (draft as unknown as CinematicAnniversaryConfig).letter.replayHint = value;
                  })
                }
              />
            </>
          ) : null}
          <Field
            label="打开信封按钮文案"
            value={config.letter.buttonText}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).letter.buttonText = value;
              })
            }
          />
          <Field
            label="信开头称呼"
            value={config.letter.greeting}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).letter.greeting = value;
              })
            }
          />
          <Field
            label="信落款"
            value={config.letter.signature}
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).letter.signature = value;
              })
            }
          />
          <Field
            label="结尾祝福"
            value={letterClosing}
            placeholder="留空则不显示结尾祝福"
            hint="客户在资料收集页填写的结尾祝福会生成到这里，可直接修改。"
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).letter.closing = value;
              })
            }
          />
          <Field
            label="信正文"
            textarea
            value={config.letter.body}
            hint="客户填写的内容或模板默认信件正文都在这里，可直接修改；段落之间用空行分隔。"
            disabled={disabled}
            onChange={(value) =>
              onChange((draft) => {
                (draft as AnniversaryConfig).letter.body = value;
              })
            }
          />
        </div>
      </LoveChapter>
    </div>
  );
}

function ConfessionEditor({
  config,
  disabled,
  onChange,
}: {
  config: ConfessionPageConfig;
  disabled: boolean;
  onChange: (mutator: (draft: EditableConfig) => void) => void;
}) {
  const patch = (mutator: (draft: ConfessionPageConfig) => void) =>
    onChange((draft) => mutator(draft as ConfessionPageConfig));

  const imageField = (
    key: Exclude<keyof ConfessionPageConfig["images"], "momentExtras" | "firstMeetingExtra">,
    label: string,
    hint?: string,
  ) => (
    <ImageField
      label={label}
      src={config.images[key].src}
      shown={config.images[key].show !== false}
      hint={hint}
      disabled={disabled}
      onToggle={(checked) =>
        patch((draft) => {
          draft.images[key].show = checked;
        })
      }
    />
  );

  const preparationImageSlots = (
    [
      { key: "preparation", label: "准备过程照片" },
      { key: "bouquet", label: "花束照片" },
      { key: "surprise", label: "告白布置照片" },
    ] as const
  )
    .map((slot, index) => ({ ...slot, index }))
    .filter(({ key }) => Boolean(config.images[key].src.trim()));

  return (
    <div className="space-y-5">
      <div className="border-line/80 bg-paper-deep/30 rounded-xl border px-4 py-3 text-xs leading-6">
        <p className="text-ink font-medium">按照表白网页的 8 个章节顺序配置</p>
        <p className="text-muted mt-1">
          下面的文案会按章节依次展示在网页中；客户资料自动生成的内容也可以在这里继续修改。
        </p>
      </div>

      <LoveChapter step="01" title="首页开场" hint="打开网页第一眼看到的封面、标题和开启按钮。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="你的名字"
            value={config.people.senderName}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.people.senderName = value; })}
          />
          <Field
            label="TA 的名字"
            value={config.people.recipientName}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.people.recipientName = value; })}
          />
          <Field
            label="首屏小标题"
            value={config.copy.hero.eyebrow}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.eyebrow = value; })}
          />
          <Field
            label="首屏主标题"
            value={config.copy.hero.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.title = value; })}
          />
          <Field
            label="首屏副标题"
            textarea
            value={config.copy.hero.subtitle}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.subtitle = value; })}
          />
          <Field
            label="开启按钮文案"
            value={config.copy.hero.button}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.button = value; })}
          />
          <Field
            label="首屏提示小字"
            value={config.copy.hero.hint}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.hint = value; })}
          />
          <Field
            label="主题强调色"
            value={config.theme.accentColor}
            placeholder="#B76E79"
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.theme.accentColor = value.trim() || "#B76E79";
              })
            }
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("opening", "首页开场封面图", "客户在首页开场章节上传的照片会替换这张图。")}
        </div>
      </LoveChapter>

      <LoveChapter step="02" title="相遇故事" hint="讲述你们第一次相遇的场景和故事。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="章节小标题"
            value={config.copy.meeting.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.meeting.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.meeting.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.meeting.title = value; })}
          />
          <Field
            label="相遇故事正文"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.meeting.paragraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.meeting.paragraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="章节金句"
            textarea
            value={config.copy.meeting.highlight}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.meeting.highlight = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("firstMeeting", "相遇故事照片 1")}
          {config.images.firstMeetingExtra ? (
            <ImageField
              label="相遇故事照片 2"
              src={config.images.firstMeetingExtra.src}
              shown={config.images.firstMeetingExtra.show !== false}
              disabled={disabled}
              onToggle={(checked) =>
                patch((draft) => {
                  if (draft.images.firstMeetingExtra) draft.images.firstMeetingExtra.show = checked;
                })
              }
            />
          ) : null}
        </div>
      </LoveChapter>

      <LoveChapter step="03" title="心动瞬间" hint="按照片顺序一一展示照片和心动文案，有内容的才显示。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="章节小标题"
            value={config.copy.moments.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.moments.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.moments.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.moments.title = value; })}
          />
        </div>
        {[
          config.images.parkWalk,
          config.images.seaside,
          config.images.starry,
          ...(config.images.momentExtras ?? []),
        ]
          .slice(0, 6)
          .map((image, index) => {
            if (!image.src.trim()) return null;
            const text = config.copy.moments.items[index]?.paragraphs.join("\n\n") ?? "";
            return (
              <MomentPairEditor
                key={index}
                index={index}
                image={image}
                text={text}
                disabled={disabled}
                onTextChange={(value) =>
                  patch((draft) => {
                    const item = draft.copy.moments.items[index] ?? { paragraphs: [] };
                    item.paragraphs = splitParagraphs(value);
                    draft.copy.moments.items[index] = item;
                  })
                }
              />
            );
          })}
      </LoveChapter>

      <LoveChapter step="04" title="我的心意" hint="最深的那句「我喜欢你」和心里独白。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="章节小标题"
            value={config.copy.feelings.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.feelings.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.title = value; })}
          />
          <Field
            label="心意独白（第 1 组段落）"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.feelings.paragraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.feelings.paragraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="核心告白句"
            value={config.copy.feelings.highlight}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.highlight = value; })}
          />
          <Field
            label="心意独白（第 2 组段落）"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.feelings.afterParagraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.feelings.afterParagraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="便签小字"
            value={config.copy.feelings.aside}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.aside = value; })}
          />
          <Field
            label="继续阅读按钮"
            value={config.copy.feelings.continueHint}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.continueHint = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("rose", "我的心意照片")}
        </div>
      </LoveChapter>

      <LoveChapter step="05" title="写给你的信" hint="信封展开后展示的完整信件。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="章节小标题"
            value={config.copy.letter.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.letter.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.title = value; })}
          />
          <Field
            label="信件引导文案"
            textarea
            value={config.copy.letter.prompt}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.prompt = value; })}
          />
          <Field
            label="完整告白信"
            textarea
            hint="段落之间用空行分隔，可用 {sender} / {recipient} 代入姓名。"
            value={config.copy.letter.content}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.content = value; })}
          />
          <Field
            label="拆开信封按钮"
            value={config.copy.letter.openButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.openButton = value; })}
          />
          <Field
            label="收起信件按钮"
            value={config.copy.letter.closeButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.closeButton = value; })}
          />
          <Field
            label="信件落款小字"
            value={config.copy.letter.footerNote}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.footerNote = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("letter", "写信主题照片")}
        </div>
      </LoveChapter>

      <LoveChapter step="06" title="告白准备" hint="花束、布置和准备过程。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="章节小标题"
            value={config.copy.preparation.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.preparation.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.preparation.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.preparation.title = value; })}
          />
          <Field
            label="花瓣动画开启按钮"
            value={config.copy.preparation.petalsOnLabel}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.preparation.petalsOnLabel = value;
              })
            }
          />
          <Field
            label="花瓣动画关闭按钮"
            value={config.copy.preparation.petalsOffLabel}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.preparation.petalsOffLabel = value;
              })
            }
          />
        </div>
        {preparationImageSlots.length === 0 ? (
          <EmptyChapterHint text="客户尚未上传告白准备照片；上传后按照片数量显示对应的准备片段。" />
        ) : (
          <div className="space-y-3">
            {preparationImageSlots.map((slot) => (
              <MomentPairEditor
                key={slot.key}
                index={slot.index}
                image={{
                  src: config.images[slot.key].src,
                  alt: config.images[slot.key].alt,
                }}
                kind="准备片段"
                text={
                  config.copy.preparation.items[slot.index]?.paragraphs.join("\n\n") ?? ""
                }
                disabled={disabled}
                onTextChange={(value) =>
                  patch((draft) => {
                    const item = draft.copy.preparation.items[slot.index];
                    if (item) item.paragraphs = splitParagraphs(value);
                  })
                }
              />
            ))}
          </div>
        )}
      </LoveChapter>

      <LoveChapter step="07" title="正式告白" hint="正式表白这一刻的文案、提问与回应按钮。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="章节小标题"
            value={config.copy.confession.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.confession.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.title = value; })}
          />
          <Field
            label="开场独白"
            textarea
            value={config.copy.confession.prelude}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.prelude = value; })}
          />
          <Field
            label="正式告白正文"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.confession.core}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.core = value; })}
          />
          <Field
            label="核心告白句"
            value={config.copy.confession.highlight}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.highlight = value; })}
          />
          <Field
            label="告白提问"
            value={config.copy.confession.question}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.question = value; })}
          />
          <Field
            label="接受按钮文案"
            value={config.copy.confession.acceptButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.acceptButton = value; })}
          />
          <Field
            label="再想想按钮文案"
            value={config.copy.confession.thinkButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.thinkButton = value; })}
          />
          <Field
            label="提示小字"
            value={config.copy.confession.hint}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.hint = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("courage", "正式告白照片 1")}
          {imageField("confession", "正式告白照片 2")}
        </div>
      </LoveChapter>

      <LoveChapter step="08" title="回应与结尾" hint="TA 点击「我愿意」或「让我想想」后展示的结尾文案与纪念日邀请。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="我愿意 · 成功标题"
            value={config.copy.ending.accepted.title}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.ending.accepted.title = value; })
            }
          />
          <Field
            label="我愿意 · 成功正文"
            textarea
            value={config.copy.ending.accepted.paragraphs.join("\n\n")}
            hint="段落之间用空行分隔。"
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.paragraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="我愿意 · 结尾祝福"
            value={config.copy.ending.accepted.closing}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.ending.accepted.closing = value; })
            }
          />
          <Field
            label="纪念日邀请标题"
            value={config.copy.ending.accepted.anniversary.inviteTitle}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.inviteTitle = value;
              })
            }
          />
          <Field
            label="纪念日邀请说明"
            value={config.copy.ending.accepted.anniversary.inviteDescription}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.inviteDescription = value;
              })
            }
          />
          <Field
            label="设置纪念日按钮"
            value={config.copy.ending.accepted.anniversary.setButton}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.setButton = value;
              })
            }
          />
          <Field
            label="以后再说按钮"
            value={config.copy.ending.accepted.anniversary.skipButton}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.skipButton = value;
              })
            }
          />
          <Field
            label="纪念日祝福语"
            value={config.copy.ending.accepted.anniversary.blessing}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.blessing = value;
              })
            }
          />
          <Field
            label="让我想想 · 标题"
            value={config.copy.ending.thinking.title}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.ending.thinking.title = value; })
            }
          />
          <Field
            label="让我想想 · 正文"
            textarea
            value={config.copy.ending.thinking.paragraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.thinking.paragraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="让我想想 · 结尾"
            value={config.copy.ending.thinking.closing}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.ending.thinking.closing = value; })
            }
          />
          <Field
            label="回到顶部文案"
            value={config.copy.footer.backToTop}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.footer.backToTop = value; })}
          />
          <Field
            label="页脚品牌文案"
            value={config.copy.footer.brand}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.footer.brand = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <ToggleField
            label="展示花瓣动画"
            checked={config.options.showPetals}
            disabled={disabled}
            onChange={(checked) => patch((draft) => { draft.options.showPetals = checked; })}
          />
          <ToggleField
            label="展示章节进度条"
            checked={config.options.showChapterProgress}
            disabled={disabled}
            onChange={(checked) =>
              patch((draft) => { draft.options.showChapterProgress = checked; })
            }
          />
        </div>
      </LoveChapter>
    </div>
  );
}

function LetterEditor({
  config,
  disabled,
  onChange,
}: {
  config: LetterConfessionConfig;
  disabled: boolean;
  onChange: (mutator: (draft: EditableConfig) => void) => void;
}) {
  const patch = (mutator: (draft: LetterConfessionConfig) => void) =>
    onChange((draft) => mutator(draft as LetterConfessionConfig));

  const imageField = (
    key: Exclude<keyof LetterConfessionConfig["images"], "momentExtras" | "meetingExtra">,
    label: string,
    hint?: string,
  ) => (
    <ImageField
      label={label}
      src={config.images[key].src}
      shown={config.images[key].show !== false}
      hint={hint}
      disabled={disabled}
      onToggle={(checked) =>
        patch((draft) => {
          draft.images[key].show = checked;
        })
      }
    />
  );

  const preparationImageSlots = (
    [
      { key: "preparation", label: "准备过程照片" },
      { key: "bouquet", label: "花束照片" },
      { key: "garden", label: "告白布置照片" },
    ] as const
  )
    .map((slot, index) => ({ ...slot, index }))
    .filter(({ key }) => Boolean(config.images[key].src.trim()));

  return (
    <div className="space-y-5">
      <div className="border-line/80 bg-paper-deep/30 rounded-xl border px-4 py-3 text-xs leading-6">
        <p className="text-ink font-medium">按照表白网页的 8 个章节顺序配置</p>
        <p className="text-muted mt-1">
          下面的文案会按章节依次展示在网页中；客户资料自动生成的内容也可以在这里继续修改。
        </p>
      </div>

      <LoveChapter step="01" title="首页开场" hint="信封封面、收件人和拆信按钮。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="你的名字"
            value={config.people.senderName}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.people.senderName = value; })}
          />
          <Field
            label="TA 的名字"
            value={config.people.recipientName}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.people.recipientName = value; })}
          />
          <Field
            label="首屏眉题"
            value={config.copy.hero.eyebrow}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.eyebrow = value; })}
          />
          <Field
            label="首屏主标题"
            value={config.copy.hero.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.title = value; })}
          />
          <Field
            label="首屏副标题"
            value={config.copy.hero.subtitle}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.subtitle = value; })}
          />
          <Field
            label="收件人标签"
            value={config.copy.hero.recipientLabel}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.recipientLabel = value; })}
          />
          <Field
            label="寄件人标签"
            value={config.copy.hero.senderLabel}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.senderLabel = value; })}
          />
          <Field
            label="蜡封文字"
            value={config.copy.hero.seal}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.seal = value; })}
          />
          <Field
            label="拆信按钮文案"
            value={config.copy.hero.button}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.button = value; })}
          />
          <Field
            label="继续阅读按钮"
            value={config.copy.hero.continueButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.continueButton = value; })}
          />
          <Field
            label="跳过动画按钮"
            value={config.copy.hero.skipButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.skipButton = value; })}
          />
          <Field
            label="信封展开提示"
            value={config.copy.hero.openingText}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.openingText = value; })}
          />
          <Field
            label="首屏提示小字"
            value={config.copy.hero.hint}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.hero.hint = value; })}
          />
          <Field
            label="主题强调色"
            value={config.theme.accent}
            placeholder="#9b625d"
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                const color = value.trim() || "#9b625d";
                draft.theme.accent = color;
                draft.theme.blush = color;
              })
            }
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("opening", "首页信封照片", "客户在首页开场章节上传的照片会替换这张图。")}
        </div>
      </LoveChapter>

      <LoveChapter step="02" title="相遇故事" hint="故事从一次普通的相遇开始。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="页眉小标题"
            value={config.copy.opening.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.opening.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.opening.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.opening.title = value; })}
          />
          <Field
            label="相遇故事（客户资料）"
            textarea
            value={config.copy.opening.story ?? ""}
            placeholder="留空则使用模板默认的开头文案。"
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.opening.story = value; })}
          />
          <Field
            label="默认开头段落"
            textarea
            hint="段落之间用空行分隔；填写了上面的相遇故事时优先展示故事。"
            value={config.copy.opening.paragraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.opening.paragraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="初次相遇日期（可选）"
            type="date"
            value={config.copy.opening.date ?? ""}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.opening.date = value || undefined; })
            }
          />
          <Field
            label="章节金句"
            textarea
            value={config.copy.opening.highlight}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.opening.highlight = value; })}
          />
          <Field
            label="页脚小字"
            value={config.copy.opening.footer}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.opening.footer = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("meeting", "相遇故事照片 1")}
          {config.images.meetingExtra ? (
            <ImageField
              label="相遇故事照片 2"
              src={config.images.meetingExtra.src}
              shown={config.images.meetingExtra.show !== false}
              disabled={disabled}
              onToggle={(checked) =>
                patch((draft) => {
                  if (draft.images.meetingExtra) draft.images.meetingExtra.show = checked;
                })
              }
            />
          ) : null}
        </div>
      </LoveChapter>

      <LoveChapter step="03" title="心动瞬间" hint="按照片顺序一一展示照片和心动文案，有内容的才显示。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="页眉小标题"
            value={config.copy.moments.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.moments.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.moments.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.moments.title = value; })}
          />
        </div>
        {[
          config.images.park,
          config.images.seaside,
          config.images.starry,
          ...(config.images.momentExtras ?? []),
        ]
          .slice(0, 6)
          .map((image, index) => {
            if (!image.src.trim()) return null;
            const legacyTexts = [
              config.copy.moments.captions.park,
              config.copy.moments.captions.seaside,
              config.copy.moments.captions.starry,
              ...(config.images.momentExtras ?? []).map((item) => item.caption ?? ""),
            ];
            const text =
              config.copy.moments.items?.[index]?.paragraphs.join("\n\n") ??
              legacyTexts[index] ??
              "";
            return (
              <MomentPairEditor
                key={index}
                index={index}
                image={image}
                text={text}
                disabled={disabled}
                onTextChange={(value) =>
                  patch((draft) => {
                    const legacy = [
                      draft.copy.moments.captions.park,
                      draft.copy.moments.captions.seaside,
                      draft.copy.moments.captions.starry,
                      ...(draft.images.momentExtras ?? []).map(
                        (item) => item.caption ?? "",
                      ),
                    ];
                    const items =
                      draft.copy.moments.items ??
                      legacy.map((item) => ({
                        paragraphs: item ? splitParagraphs(item) : [],
                      }));
                    items[index] = { paragraphs: splitParagraphs(value) };
                    draft.copy.moments.items = items;
                  })
                }
              />
            );
          })}
        <Field
          label="结尾总结"
          textarea
          value={config.copy.moments.closing}
          disabled={disabled}
          onChange={(value) => patch((draft) => { draft.copy.moments.closing = value; })}
        />
      </LoveChapter>

      <LoveChapter step="04" title="我的心意" hint="藏在心里很久的那句话。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="页眉小标题"
            value={config.copy.feelings.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.feelings.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.title = value; })}
          />
          <Field
            label="心意独白（第 1 组段落）"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.feelings.paragraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.feelings.paragraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="核心告白句"
            value={config.copy.feelings.highlight}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.highlight = value; })}
          />
          <Field
            label="心意独白（第 2 组段落）"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.feelings.afterParagraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.feelings.afterParagraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="便签小字"
            value={config.copy.feelings.aside}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.feelings.aside = value; })}
          />
          <Field
            label="便签日期（可选）"
            type="date"
            value={config.copy.feelings.date ?? ""}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.feelings.date = value || undefined; })
            }
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("rose", "我的心意照片")}
        </div>
      </LoveChapter>

      <LoveChapter step="05" title="写给你的信" hint="展开信纸后读到的完整告白信。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="页眉小标题"
            value={config.copy.letter.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.letter.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.title = value; })}
          />
          <Field
            label="引导文案"
            textarea
            value={config.copy.letter.prompt}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.prompt = value; })}
          />
          <Field
            label="完整告白信"
            textarea
            hint="段落之间用空行分隔，可用 **文字** 标记重点，{sender} / {recipient} 代入姓名。"
            value={config.copy.letter.content}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.content = value; })}
          />
          <Field
            label="展开信件按钮"
            value={config.copy.letter.openButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.openButton = value; })}
          />
          <Field
            label="直接阅读按钮"
            value={config.copy.letter.skipButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.skipButton = value; })}
          />
          <Field
            label="信纸展开提示"
            value={config.copy.letter.openingText}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.openingText = value; })}
          />
          <Field
            label="收起信件按钮"
            value={config.copy.letter.closeButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.closeButton = value; })}
          />
          <Field
            label="写信日期（可选）"
            type="date"
            value={config.copy.letter.date ?? ""}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.letter.date = value || undefined; })
            }
          />
          <Field
            label="邮戳文字"
            value={config.copy.letter.stamp}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.stamp = value; })}
          />
          <Field
            label="信件落款小字"
            value={config.copy.letter.footerNote}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.letter.footerNote = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("writing", "写信主题照片")}
        </div>
      </LoveChapter>

      <LoveChapter step="06" title="告白准备" hint="为了今天准备的花束、布置和心意。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="页眉小标题"
            value={config.copy.preparation.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.preparation.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.preparation.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.preparation.title = value; })}
          />
          <Field
            label="告白准备故事（客户资料）"
            textarea
            value={config.copy.preparation.story ?? ""}
            placeholder="留空则使用模板默认的准备文案。"
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.preparation.story = value; })
            }
          />
          <Field
            label="开场引导"
            textarea
            value={config.copy.preparation.intro}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.preparation.intro = value; })
            }
          />
          <Field
            label="结尾过渡文案"
            textarea
            value={config.copy.preparation.closing}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.preparation.closing = value; })
            }
          />
          <Field
            label="继续阅读按钮"
            value={config.copy.preparation.continueButton}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.preparation.continueButton = value; })
            }
          />
        </div>
        {preparationImageSlots.length === 0 ? (
          <EmptyChapterHint text="客户尚未上传告白准备照片；上传后按照片数量显示对应的准备片段。" />
        ) : (
          <div className="space-y-3">
            {preparationImageSlots.map((slot) => {
              const captionKey = slot.key as keyof typeof config.copy.preparation.captions;
              return (
                <MomentPairEditor
                  key={slot.key}
                  index={slot.index}
                  image={{
                    src: config.images[slot.key].src,
                    alt: config.images[slot.key].alt,
                  }}
                  kind="准备片段"
                  text={config.copy.preparation.captions[captionKey] ?? ""}
                  disabled={disabled}
                  onTextChange={(value) =>
                    patch((draft) => {
                      draft.copy.preparation.captions[captionKey] = value;
                    })
                  }
                />
              );
            })}
          </div>
        )}
      </LoveChapter>

      <LoveChapter step="07" title="正式告白" hint="最后一页，亲口说出的那句喜欢。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="页眉小标题"
            value={config.copy.confession.label}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.label = value; })}
          />
          <Field
            label="章节标题"
            value={config.copy.confession.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.title = value; })}
          />
          <Field
            label="开场独白"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.confession.prelude.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.confession.prelude = splitParagraphs(value);
              })
            }
          />
          <Field
            label="正式告白正文"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.confession.core.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.confession.core = splitParagraphs(value);
              })
            }
          />
          <Field
            label="核心告白句"
            value={config.copy.confession.highlight}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.highlight = value; })}
          />
          <Field
            label="告白提问"
            value={config.copy.confession.question}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.question = value; })}
          />
          <Field
            label="接受按钮文案"
            value={config.copy.confession.acceptButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.acceptButton = value; })}
          />
          <Field
            label="再想想按钮文案"
            value={config.copy.confession.thinkButton}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.thinkButton = value; })}
          />
          <Field
            label="提示小字"
            value={config.copy.confession.hint}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.hint = value; })}
          />
          <Field
            label="选择后的提示"
            value={config.copy.confession.chosenNote}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.confession.chosenNote = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {imageField("courage", "正式告白照片 1")}
          {imageField("confession", "正式告白照片 2")}
        </div>
      </LoveChapter>

      <LoveChapter step="08" title="回应与结尾" hint="TA 点击「我愿意」或「让我想想」后的回信与结尾。">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="我愿意 · 邮戳"
            value={config.copy.ending.accepted.stamp}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.ending.accepted.stamp = value; })}
          />
          <Field
            label="我愿意 · 成功标题"
            value={config.copy.ending.accepted.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.ending.accepted.title = value; })}
          />
          <Field
            label="我愿意 · 成功正文"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.ending.accepted.paragraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.paragraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="我愿意 · 落款"
            value={config.copy.ending.accepted.signature}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.ending.accepted.signature = value; })}
          />
          <Field
            label="我愿意 · 结尾祝福"
            value={config.copy.ending.accepted.closing}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.ending.accepted.closing = value; })}
          />
          <Field
            label="再读一遍按钮"
            value={config.copy.ending.accepted.replayButton}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => { draft.copy.ending.accepted.replayButton = value; })
            }
          />
          <Field
            label="纪念日邀请标题"
            value={config.copy.ending.accepted.anniversary.title}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.title = value;
              })
            }
          />
          <Field
            label="纪念日邀请说明"
            value={config.copy.ending.accepted.anniversary.description}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.description = value;
              })
            }
          />
          <Field
            label="设置纪念日按钮"
            value={config.copy.ending.accepted.anniversary.setButton}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.setButton = value;
              })
            }
          />
          <Field
            label="以后再说按钮"
            value={config.copy.ending.accepted.anniversary.skipButton}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.skipButton = value;
              })
            }
          />
          <Field
            label="纪念日祝福语"
            value={config.copy.ending.accepted.anniversary.blessing}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.accepted.anniversary.blessing = value;
              })
            }
          />
          <Field
            label="让我想想 · 标题"
            value={config.copy.ending.thinking.title}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.ending.thinking.title = value; })}
          />
          <Field
            label="让我想想 · 正文"
            textarea
            hint="段落之间用空行分隔。"
            value={config.copy.ending.thinking.paragraphs.join("\n\n")}
            disabled={disabled}
            onChange={(value) =>
              patch((draft) => {
                draft.copy.ending.thinking.paragraphs = splitParagraphs(value);
              })
            }
          />
          <Field
            label="让我想想 · 落款"
            value={config.copy.ending.thinking.signature}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.ending.thinking.signature = value; })}
          />
          <Field
            label="让我想想 · 结尾"
            value={config.copy.ending.thinking.closing}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.ending.thinking.closing = value; })}
          />
          <Field
            label="页脚品牌文案"
            value={config.copy.footer.brand}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.footer.brand = value; })}
          />
          <Field
            label="页脚小字"
            value={config.copy.footer.note}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.footer.note = value; })}
          />
          <Field
            label="回到顶部文案"
            value={config.copy.footer.backToTop}
            disabled={disabled}
            onChange={(value) => patch((draft) => { draft.copy.footer.backToTop = value; })}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <ToggleField
            label="展示阅读进度条"
            checked={config.options.showReadingProgress}
            disabled={disabled}
            onChange={(checked) =>
              patch((draft) => { draft.options.showReadingProgress = checked; })
            }
          />
          <ToggleField
            label="展示信封展开动画"
            checked={config.options.enableEnvelopeAnimation}
            disabled={disabled}
            onChange={(checked) =>
              patch((draft) => { draft.options.enableEnvelopeAnimation = checked; })
            }
          />
          <ToggleField
            label="展示信纸展开动画"
            checked={config.options.enablePaperAnimation}
            disabled={disabled}
            onChange={(checked) =>
              patch((draft) => { draft.options.enablePaperAnimation = checked; })
            }
          />
        </div>
      </LoveChapter>
    </div>
  );
}
