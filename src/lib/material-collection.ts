/**
 * 客户资料收集：前后端共用的常量、状态推导与展示辅助。
 * 这里不引入任何服务端/数据库依赖，客户端表单与后台面板都可以安全引用。
 */

/** 资料收集链接默认有效期（天） */
export const MATERIAL_COLLECTION_DEFAULT_DAYS = 7;
/** 资料收集链接最长有效期（天） */
export const MATERIAL_COLLECTION_MAX_DAYS = 30;
/** 单个订单最多保留的照片数量 */
export const MATERIAL_MAX_PHOTOS = 30;
/** 链接令牌长度：32 位 base62，约 190 bit 随机熵，不可枚举 */
export const MATERIAL_TOKEN_LENGTH = 32;
export const MATERIAL_TOKEN_PATTERN = /^[0-9A-Za-z]{16,64}$/;

export type {
  MaterialFormKey,
  MaterialSubmissionData,
  MaterialSubmissionPayload,
  MaterialTimelineItem,
} from "./material-forms";

/** 公开链接的可用状态（客户侧视角） */
export type PublicMaterialState =
  | "ACTIVE"
  | "SUBMITTED"
  | "CONFIRMED"
  | "ORDER_CLOSED"
  | "EXPIRED"
  | "REVOKED";

/** 后台展示状态（商家侧视角：已提交/已确认优先保留，链接状态另行展示） */
export type AdminMaterialState = "ACTIVE" | "SUBMITTED" | "CONFIRMED" | "EXPIRED" | "REVOKED";

export type MaterialStateTimestamps = {
  tokenExpiresAt: Date;
  revokedAt: Date | null;
  submittedAt: Date | null;
  confirmedAt: Date | null;
  /** 订单状态：已取消 / 已完成时资料收集关闭，不允许再提交 */
  orderStatus?: string | null;
};

export const MATERIAL_STATE_LABELS: Record<AdminMaterialState, string> = {
  ACTIVE: "待客户填写",
  SUBMITTED: "客户已提交",
  CONFIRMED: "资料已确认",
  EXPIRED: "链接已过期",
  REVOKED: "链接已停用",
};

/** 客户填写页的公开状态标签（与后台区分语气） */
export const PUBLIC_MATERIAL_STATE_LABELS: Record<PublicMaterialState, string> = {
  ACTIVE: "待填写",
  SUBMITTED: "已提交",
  CONFIRMED: "已确认",
  ORDER_CLOSED: "订单已关闭",
  EXPIRED: "链接已过期",
  REVOKED: "链接已停用",
};

/** 订单已取消 / 已完成时，资料收集链接同步关闭 */
export function isMaterialOrderClosed(status: string | null | undefined): boolean {
  return status === "CANCELLED" || status === "COMPLETED";
}

export function isMaterialToken(value: string): boolean {
  return MATERIAL_TOKEN_PATTERN.test(value);
}

/**
 * 客户侧状态优先级：订单关闭 > 停用 > 过期 > 已确认 > 已提交 > 待填写。
 * 订单已取消/已完成，或链接过期/停用后，客户不能再提交或修改，后台仍保留已提交的资料。
 */
export function resolvePublicMaterialState(
  input: MaterialStateTimestamps,
  now: Date = new Date(),
): PublicMaterialState {
  if (isMaterialOrderClosed(input.orderStatus)) return "ORDER_CLOSED";
  if (input.revokedAt) return "REVOKED";
  if (input.tokenExpiresAt.getTime() <= now.getTime()) return "EXPIRED";
  if (input.confirmedAt) return "CONFIRMED";
  if (input.submittedAt) return "SUBMITTED";
  return "ACTIVE";
}

/**
 * 后台状态优先级：已确认 > 已提交 > 停用 > 过期 > 待填写。
 * 这样即使链接过期/停用，商家依然能看到「客户已提交」，不会遗漏客户资料；
 * 链接本身的过期/停用状态在面板里单独标注。
 */
export function resolveAdminMaterialState(
  input: MaterialStateTimestamps,
  now: Date = new Date(),
): AdminMaterialState {
  if (input.confirmedAt) return "CONFIRMED";
  if (input.submittedAt) return "SUBMITTED";
  if (input.revokedAt) return "REVOKED";
  if (input.tokenExpiresAt.getTime() <= now.getTime()) return "EXPIRED";
  return "ACTIVE";
}

/** 客户是否还可以编辑并提交 */
export function canEditMaterial(state: PublicMaterialState): boolean {
  return state === "ACTIVE" || state === "SUBMITTED";
}

/** 客户是否可以查看已上传的照片（确认后只读仍可查看；订单关闭/链接失效后不可查看） */
export function canViewMaterial(state: PublicMaterialState): boolean {
  return state === "ACTIVE" || state === "SUBMITTED" || state === "CONFIRMED";
}

/** 把 YYYY-MM-DD 显示为 YYYY年MM月DD日（保持两位月日，符合网页文案习惯） */
export function formatMaterialDate(date: string | null | undefined): string {
  if (!date) return "";
  const parts = date.split("-");
  if (parts.length !== 3) return date;
  return `${parts[0]}年${parts[1]}月${parts[2]}日`;
}
