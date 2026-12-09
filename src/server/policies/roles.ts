import type { AdminRole } from "@/server/db/generated/enums";
import { Errors } from "@/server/utils/errors";

/**
 * 角色 → 权限矩阵（服务端唯一真值）。
 * MVP 只有一个 OWNER 账号，OPERATOR/VIEWER 为后续多人协作预留，
 * 但权限判断从第一天起就集中在这里，不在页面里散落 if。
 */
export type Permission =
  | "read"
  | "customer:write"
  | "order:write"
  | "order:transition"
  | "page:write"
  | "page:publish"
  | "page:archive"
  | "asset:write"
  | "renewal:write"
  | "template:write"
  | "setting:manage"
  | "admin:manage";

const VIEWER_PERMISSIONS: readonly Permission[] = ["read"];

const OPERATOR_PERMISSIONS: readonly Permission[] = [
  ...VIEWER_PERMISSIONS,
  "customer:write",
  "order:write",
  "order:transition",
  "page:write",
  "page:publish",
  "asset:write",
  "renewal:write",
];

const OWNER_PERMISSIONS: readonly Permission[] = [
  ...OPERATOR_PERMISSIONS,
  "page:archive",
  "template:write",
  "setting:manage",
  "admin:manage",
];

export const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  OWNER: OWNER_PERMISSIONS,
  OPERATOR: OPERATOR_PERMISSIONS,
  VIEWER: VIEWER_PERMISSIONS,
};

export function permissionsOf(role: AdminRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? VIEWER_PERMISSIONS;
}

export function can(role: AdminRole, permission: Permission): boolean {
  return permissionsOf(role).includes(permission);
}

/** 服务端强制校验入口：无权限直接抛 403，不返回布尔值给调用方「自行决定」 */
export function assertPermission(role: AdminRole, permission: Permission): void {
  if (!can(role, permission)) {
    throw Errors.forbidden("当前账号没有执行该操作的权限");
  }
}
