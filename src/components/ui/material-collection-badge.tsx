import type { AdminMaterialState } from "@/lib/material-collection";

const BADGE_CLASSES: Record<AdminMaterialState, string> = {
  ACTIVE: "border-line bg-white text-muted",
  SUBMITTED: "border-[#e2cda8] bg-[#fbf3e6] text-[#8a5a18]",
  CONFIRMED: "border-[#c7dcc3] bg-[#eef6eb] text-[#2f6b3c]",
  EXPIRED: "border-[#e6c3c3] bg-[#fdf3f3] text-[#9b3b3b]",
  REVOKED: "border-line bg-paper-deep text-muted",
};

const BADGE_LABELS: Record<AdminMaterialState, string> = {
  ACTIVE: "资料待填",
  SUBMITTED: "资料已提交",
  CONFIRMED: "资料已确认",
  EXPIRED: "链接已过期",
  REVOKED: "链接已停用",
};

/** 订单列表 / 详情里的客户资料收集状态徽标（与基于网页配置的素材齐全度区分） */
export function MaterialCollectionBadge({ state }: { state: AdminMaterialState | null }) {
  if (!state) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap ${BADGE_CLASSES[state]}`}
    >
      {BADGE_LABELS[state]}
    </span>
  );
}