/**
 * 统一错误码 → HTTP 状态映射。
 * 所有业务错误必须抛 AppError，禁止在 route 里手写散落的 status/message。
 */
export const ERROR_STATUS = {
  VALIDATION_ERROR: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_STATE_TRANSITION: 409,
  PAGE_UNAVAILABLE: 404,
  PAGE_EXPIRED: 410,
  ASSET_IN_USE: 409,
  IDEMPOTENCY_CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = ERROR_STATUS[code];
    this.details = details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** 常用错误的构造快捷方式，避免各处重复写文案 */
export const Errors = {
  validation: (details?: unknown, message = "提交的数据不符合要求") =>
    new AppError("VALIDATION_ERROR", message, details),
  unauthenticated: (message = "请先登录") => new AppError("UNAUTHENTICATED", message),
  forbidden: (message = "没有执行该操作的权限") => new AppError("FORBIDDEN", message),
  notFound: (message = "资源不存在") => new AppError("NOT_FOUND", message),
  conflict: (message = "数据冲突，请刷新后重试") => new AppError("CONFLICT", message),
  invalidTransition: (message = "当前状态不允许该操作") =>
    new AppError("INVALID_STATE_TRANSITION", message),
  pageUnavailable: (message = "该页面当前不可访问") => new AppError("PAGE_UNAVAILABLE", message),
  pageExpired: (message = "该页面已到期") => new AppError("PAGE_EXPIRED", message),
  assetInUse: (message = "素材仍被页面引用，无法删除") => new AppError("ASSET_IN_USE", message),
  idempotencyConflict: (message = "重复提交的请求内容不一致") =>
    new AppError("IDEMPOTENCY_CONFLICT", message),
  payloadTooLarge: (message = "文件超出大小限制") => new AppError("PAYLOAD_TOO_LARGE", message),
  unsupportedMediaType: (message = "不支持的文件类型") =>
    new AppError("UNSUPPORTED_MEDIA_TYPE", message),
  rateLimited: (message = "操作过于频繁，请稍后再试") => new AppError("RATE_LIMITED", message),
  internal: (message = "服务暂时不可用，请稍后再试") => new AppError("INTERNAL_ERROR", message),
};
