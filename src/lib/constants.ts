import type { OrderStatus, PageStatus } from "@/server/db/generated/enums";

/** 会话 Cookie 名（HttpOnly，服务端签发） */
export const SESSION_COOKIE_NAME = "ecards_session";

/** CSRF 双提交令牌：Cookie 可被前端读取，请求头需携带同值 */
export const CSRF_COOKIE_NAME = "ecards_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

/** 登录保护：10 分钟内最多 5 次失败，连续 5 次失败锁定 15 分钟 */
export const LOGIN_RATE_LIMIT = {
  maxAttempts: 5,
  windowMs: 10 * 60 * 1000,
  lockMinutes: 15,
} as const;

/** MVP 快捷套餐天数（价格由后台手工录入，不建价格表） */
export const PACKAGE_DAYS = [30, 90, 365] as const;

/** 恋爱纪念日模板编码（MVP 唯一模板） */
export const LOVE_TEMPLATE_CODE = "love-v1";

/** 上传限制：前端提示 + 服务端强制校验共用同一份规则 */
export const UPLOAD_RULES = {
  IMAGE: {
    maxSizeMbKey: "MAX_IMAGE_SIZE_MB",
    mimeTypes: ["image/jpeg", "image/png", "image/webp"] as const,
    extensions: ["jpg", "jpeg", "png", "webp"] as const,
  },
  AUDIO: {
    maxSizeMbKey: "MAX_AUDIO_SIZE_MB",
    mimeTypes: ["audio/mpeg", "audio/mp4", "audio/aac"] as const,
    extensions: ["mp3", "m4a", "aac"] as const,
  },
} as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "待处理",
  ASSET_PENDING: "待收集素材",
  ASSET_COLLECTED: "素材已收集",
  PRODUCING: "制作中",
  REVIEWING: "待审核",
  TO_DELIVER: "待交付",
  COMPLETED: "已完成",
  CANCELLED: "已取消",
  AFTER_SALES: "售后处理中",
};

export const PAGE_STATUS_LABELS: Record<PageStatus, string> = {
  DRAFT: "草稿",
  PUBLISHED: "已发布",
  PAUSED: "已暂停",
  EXPIRED: "已到期",
  ARCHIVED: "已归档",
};

/** 分页默认值（列表接口统一使用） */
export const PAGINATION = {
  defaultPage: 1,
  defaultPageSize: 20,
  maxPageSize: 100,
} as const;
