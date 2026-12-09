import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { AppError, Errors } from "@/server/utils/errors";
import { assertPermission, type Permission } from "@/server/policies/roles";
import { resolveSession, type ResolvedSession } from "./session";

export type AuthContext = ResolvedSession;

/** 读取当前请求的会话令牌（不校验） */
export async function readSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const token = await readSessionToken();
  if (!token) return null;
  return resolveSession(token);
}

type RequireOptions = {
  /** 初始密码未修改时是否放行（仅认证相关接口与改密页需要为 true） */
  allowMustChangePassword?: boolean;
};

/**
 * API 层鉴权：未登录 401，初始密码未改 403。
 * 每个受保护 Route Handler 的第一行都应调用它。
 */
export async function requireAdmin(options: RequireOptions = {}): Promise<AuthContext> {
  const context = await getAuthContext();

  if (!context) {
    throw Errors.unauthenticated("登录状态已失效，请重新登录");
  }

  if (context.admin.mustChangePassword && !options.allowMustChangePassword) {
    throw new AppError("FORBIDDEN", "请先修改初始密码后再继续操作");
  }

  return context;
}

/** API 层权限校验：先过会话，再过角色矩阵 */
export async function requirePermission(permission: Permission): Promise<AuthContext> {
  const context = await requireAdmin();
  assertPermission(context.admin.role, permission);
  return context;
}

/**
 * 页面层鉴权：未登录跳登录页，初始密码未改跳改密页。
 * 只用于 Server Component / layout，不能用于 Route Handler（redirect 不适用于 API）。
 */
export async function requirePageAdmin(options: RequireOptions = {}): Promise<AuthContext> {
  const context = await getAuthContext();

  if (!context) {
    redirect("/admin/login");
  }

  if (context.admin.mustChangePassword && !options.allowMustChangePassword) {
    redirect("/admin/change-password");
  }

  return context;
}
