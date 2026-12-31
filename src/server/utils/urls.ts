import "server-only";
import { serverEnv } from "@/lib/env";

/**
 * 绝对地址统一出口（《时屿域名体系规范》9.1）：
 * 生成客户链接、二维码、跳转地址时只读环境变量，绝不使用请求头 Host，
 * 避免 Host 头注入把客户引导到攻击者域名。
 */

function join(base: string, path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base.replace(/\/+$/, "")}${normalized}`;
}

/** 客户展示页正式地址，例如 https://love.shiyuweb.cn/love/xxxxxxxx */
export function customerPageUrl(slug: string): string {
  return join(serverEnv().LOVE_URL, `/love/${slug}`);
}

/** 后台绝对地址（邮件、跳转、预览入口使用） */
export function adminUrl(path = "/admin"): string {
  return join(serverEnv().ADMIN_URL, path);
}

/** 展示域公开地址（模板示例页等），例如 https://love.shiyuweb.cn/templates/love-v1 */
export function loveUrl(path: string): string {
  return join(serverEnv().LOVE_URL, path);
}

/** 客户资料收集链接：始终使用展示域 LOVE_URL，不接受请求 Host */
export function materialCollectionUrl(token: string): string {
  return loveUrl(`/collect/${encodeURIComponent(token)}`);
}

/** 品牌官网地址 */
export function siteUrl(path = "/"): string {
  return join(serverEnv().SITE_URL, path);
}
