import type { PageStatusKey } from "@/types/api";

/**
 * 客户访问判定（纯函数）。
 * 规则集中在一处：路由、服务、测试共用同一份判断，避免「页面能看但素材能下」这类不一致。
 *
 * - 预览（管理员）不看状态与到期时间
 * - 草稿 / 已暂停 / 已归档：统一按「不可用」处理，不透露具体原因
 * - 已到期或服务端时间超过 expireAt：按「到期」处理
 * - 其余（已发布且未到期）：可访问
 */

export type PageAccess = "ok" | "expired" | "unavailable";

export function decidePageAccess(input: {
  status: PageStatusKey;
  expireAt: Date;
  now: Date;
  preview?: boolean;
}): PageAccess {
  if (input.preview) return "ok";

  switch (input.status) {
    case "PUBLISHED":
      return input.expireAt.getTime() <= input.now.getTime() ? "expired" : "ok";
    case "EXPIRED":
      return "expired";
    case "DRAFT":
    case "PAUSED":
    case "ARCHIVED":
    default:
      return "unavailable";
  }
}
