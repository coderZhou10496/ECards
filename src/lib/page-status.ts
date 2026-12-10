import type { PageStatusKey } from "@/types/api";

/**
 * 网页状态机（纯函数，前后端共用）。
 * 对应《时屿前后端开发规范》3.6 的四态：DRAFT / PUBLISHED / EXPIRED / ARCHIVED。
 *
 * 合法流转只有四条，其余一律拒绝：
 * - publish   发布：DRAFT → PUBLISHED
 * - unpublish 下架为草稿：PUBLISHED → DRAFT
 * - archive   归档：DRAFT / PUBLISHED / EXPIRED → ARCHIVED
 * - restore   恢复为草稿：ARCHIVED → DRAFT（重新上线需再走一次发布）
 *
 * 说明：EXPIRED 由服务端按 expireAt 判定，后台不能手工「发布」过期网页；
 * 归档后 slug 不变，恢复并重新发布后原链接与二维码继续有效。
 */

export type PageAction = "publish" | "unpublish" | "archive" | "restore";

export const PAGE_ACTION_LABELS: Record<PageAction, string> = {
  publish: "发布",
  unpublish: "下架为草稿",
  archive: "归档",
  restore: "恢复为草稿",
};

export const PAGE_ACTION_HINTS: Record<PageAction, string> = {
  publish: "发布后客户可凭专属链接与二维码访问，到期时间到时自动拦截。",
  unpublish: "下架后链接立即失效（显示失效页），配置与素材保留，可再次发布。",
  archive: "归档后链接失效，数据保留；需要重新上线时先恢复为草稿再发布。",
  restore: "恢复到草稿状态，不会自动对外开放，确认内容后再发布。",
};

/** 每种动作需要的权限：发布/下架走 page:publish，归档/恢复走 page:archive */
export const PAGE_ACTION_PERMISSIONS = {
  publish: "page:publish",
  unpublish: "page:publish",
  archive: "page:archive",
  restore: "page:archive",
} as const satisfies Record<PageAction, string>;

const TRANSITIONS: Record<PageStatusKey, Partial<Record<PageAction, PageStatusKey>>> = {
  DRAFT: { publish: "PUBLISHED", archive: "ARCHIVED" },
  PUBLISHED: { unpublish: "DRAFT", archive: "ARCHIVED" },
  EXPIRED: { archive: "ARCHIVED" },
  ARCHIVED: { restore: "DRAFT" },
};

/** 计算目标状态；不合法返回 null（调用方据此给出可读错误） */
export function nextPageStatus(current: PageStatusKey, action: PageAction): PageStatusKey | null {
  return TRANSITIONS[current]?.[action] ?? null;
}

/** 某个状态下可执行的动作（后台按钮由这份结果渲染，服务端仍会独立校验） */
export function availablePageActions(current: PageStatusKey): PageAction[] {
  const actions = TRANSITIONS[current];
  return (Object.keys(actions) as PageAction[]).filter((action) => Boolean(actions[action]));
}
