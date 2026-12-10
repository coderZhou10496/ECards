/**
 * 素材齐全度（派生标记，不是订单状态）。
 * 订单状态已收敛为 7 态，素材是否收齐改由网页配置推断，避免为「等素材」多养一个状态。
 * 只看必要项：封面、照片≥1、情书、时间轴≥1；音乐属于选配，不计入。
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

export function summarizeMaterials(config: unknown): MaterialSummary {
  const value = config && typeof config === "object" ? (config as Record<string, unknown>) : {};
  const missing: string[] = [];

  const cover = value.coverAssetId;
  if (typeof cover !== "string" || cover.length === 0) missing.push("封面");

  const photos = Array.isArray(value.photos) ? value.photos : [];
  if (photos.length === 0) missing.push("照片");

  const letter = value.letter;
  if (typeof letter !== "string" || letter.trim().length === 0) missing.push("情书");

  const timeline = Array.isArray(value.timeline) ? value.timeline : [];
  if (timeline.length === 0) missing.push("时间轴");

  const total = MATERIAL_ITEMS.length;
  return {
    filled: total - missing.length,
    total,
    missing,
    ready: missing.length === 0,
  };
}
