import type { OrderStatus, PageStatus } from "@/server/db/generated/enums";

/** 会话 Cookie 名（HttpOnly，服务端签发） */
export const SESSION_COOKIE_NAME = "ecards_session";

/** CSRF 双提交令牌：Cookie 可被前端读取，请求头需携带同值 */
export const CSRF_COOKIE_NAME = "ecards_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

/** 登录频率阈值：同一 IP + 账号 10 分钟内超过 5 次失败会记日志（仅统计，不拦截） */
export const LOGIN_RATE_LIMIT = {
  maxAttempts: 5,
  windowMs: 10 * 60 * 1000,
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
  PRODUCING: "制作中",
  TO_DELIVER: "待交付",
  COMPLETED: "已完成",
  CANCELLED: "已取消",
};

export const PAGE_STATUS_LABELS: Record<PageStatus, string> = {
  DRAFT: "草稿",
  PUBLISHED: "已发布",
  EXPIRED: "已到期",
  ARCHIVED: "已归档",
};

/** 分页默认值（列表接口统一使用） */
export const PAGINATION = {
  defaultPage: 1,
  defaultPageSize: 20,
  maxPageSize: 100,
} as const;

/** 操作日志动作的中文说明（未登记的动作直接展示原始码，便于排障） */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  LOGIN_SUCCESS: "登录成功",
  LOGIN_FAILED: "登录失败",
  LOGIN_LOCKED: "账号锁定",
  LOGOUT: "退出登录",
  PASSWORD_CHANGED: "修改密码",
  PASSWORD_CHANGE_FAILED: "修改密码失败",
  CUSTOMER_CREATED: "新建客户",
  CUSTOMER_UPDATED: "编辑客户",
  CUSTOMER_ARCHIVED: "停用客户",
  CUSTOMER_RESTORED: "恢复客户",
  CUSTOMER_DELETED: "删除客户",
  ORDER_CREATED: "创建订单",
  ORDER_UPDATED: "修改订单",
  ORDER_STATUS_CHANGED: "订单状态变更",
  ORDER_DELETED: "删除订单",
  ORDER_MATERIAL_LINK_CREATED: "生成资料收集链接",
  ORDER_MATERIAL_LINK_REVOKED: "停用资料收集链接",
  ORDER_MATERIAL_SUBMITTED: "客户提交资料",
  ORDER_MATERIAL_CONFIRMED: "确认客户资料",
  ORDER_MATERIAL_REOPENED: "重新开放资料修改",
  TEMPLATE_STATUS_CHANGED: "模板启停",
  PAGE_CREATED: "创建网页",
  PAGE_CONFIG_UPDATED: "保存网页配置",
  PAGE_PUBLISHED: "发布网页",
  PAGE_UNPUBLISHED: "下架网页",
  PAGE_ARCHIVED: "归档网页",
  PAGE_RESTORED: "恢复网页为草稿",
  ASSET_UPLOADED: "上传素材",
  ASSET_DELETED: "删除素材",
};
