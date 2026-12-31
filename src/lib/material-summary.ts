/**
 * 素材齐全度（派生标记，不是订单状态）。
 * 订单状态已收敛为 7 态，素材是否收齐改由网页配置推断，避免为「等素材」多养一个状态。
 * 同时兼容旧版通用配置与现网四套模板配置（恋爱纪念日 love-v4/v5、恋爱表白 confession-v1/v2）。
 */

export type MaterialSummary = {
  /** 已齐项数 */
  filled: number;
  /** 必要项总数 */
  total: number;
  /** 缺哪些（中文名，直接可展示） */
  missing: string[];
  ready: boolean;
};

export const MATERIAL_ITEMS = ["封面", "照片", "情书", "时间轴"] as const;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : {};
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isShownImage(value: unknown): boolean {
  const image = asRecord(value);
  return hasText(image.src) && image.show !== false;
}

function hasVisibleImage(image: unknown, show?: unknown, enabled?: unknown): boolean {
  return hasText(image) && show !== false && enabled !== false;
}

function summarizeLegacy(value: UnknownRecord): MaterialSummary {
  const checks = [
    {
      label: "封面",
      ok: hasText(value.coverAssetId),
    },
    {
      label: "照片",
      ok: Array.isArray(value.photos) && value.photos.length > 0,
    },
    {
      label: "情书",
      ok: hasText(value.letter),
    },
    {
      label: "时间轴",
      ok: Array.isArray(value.timeline) && value.timeline.length > 0,
    },
  ];
  return buildSummary(checks);
}

function summarizeLoveTemplate(value: UnknownRecord): MaterialSummary {
  const hero = asRecord(value.hero);
  const meeting = asRecord(value.meeting);
  const anniversary = asRecord(value.anniversary);
  const letter = asRecord(value.letter);

  const sectionPhotos = ["daily", "dating", "travel", "dates"].flatMap((key) => {
    const items = asRecord(value[key]).items;
    return Array.isArray(items) ? items : [];
  });
  const hasSectionPhoto = sectionPhotos.some((item) => {
    const row = asRecord(item);
    return hasVisibleImage(row.image, row.showImage, row.enabled);
  });
  const hasExtraPhoto =
    hasVisibleImage(meeting.image, meeting.showImage, meeting.enabled) ||
    hasVisibleImage(anniversary.mainImage, anniversary.showMainImage) ||
    hasVisibleImage(anniversary.secondaryImage, anniversary.showSecondaryImage) ||
    hasSectionPhoto;

  const dates = asRecord(value.dates).items;
  const milestones = asRecord(value.milestones).items;
  const timelineItems = Array.isArray(dates) && dates.length > 0
    ? dates
    : Array.isArray(milestones)
      ? milestones
      : [];

  const checks = [
    { label: "封面", ok: hasVisibleImage(hero.image, hero.showImage) },
    { label: "照片", ok: hasExtraPhoto },
    { label: "情书", ok: hasText(letter.body) },
    { label: "时间轴", ok: timelineItems.length > 0 },
  ];
  return buildSummary(checks);
}

function summarizeProposalTemplate(value: UnknownRecord): MaterialSummary {
  const images = asRecord(value.images);
  const copy = asRecord(value.copy);
  const letter = asRecord(copy.letter);

  const checks = [
    { label: "封面", ok: isShownImage(images.opening) },
    {
      label: "照片",
      ok: Object.entries(images).some(
        ([key, image]) => key !== "opening" && isShownImage(image),
      ),
    },
    { label: "情书", ok: hasText(letter.content) },
  ];
  return buildSummary(checks);
}

function buildSummary(checks: { label: string; ok: boolean }[]): MaterialSummary {
  const missing = checks.filter((item) => !item.ok).map((item) => item.label);
  const total = checks.length;
  return {
    filled: total - missing.length,
    total,
    missing,
    ready: missing.length === 0,
  };
}

export function summarizeMaterials(config: unknown): MaterialSummary {
  const value = asRecord(config);
  // 新版表白模板（confession-v1/v2）：copy + images 结构
  if (value.copy && value.images) return summarizeProposalTemplate(value);
  // 新版恋爱纪念日模板（love-v4/v5）：couple + hero + 章节结构
  if (value.couple && value.hero) return summarizeLoveTemplate(value);
  return summarizeLegacy(value);
}
