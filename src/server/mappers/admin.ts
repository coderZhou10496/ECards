import "server-only";
import type { AdminModel } from "@/server/db/generated/models";
import type { CurrentAdmin } from "@/types/api";

/** 对外暴露的管理员信息：只给必要字段，绝不返回密码哈希等敏感数据 */
export function toCurrentAdmin(admin: AdminModel): CurrentAdmin {
  return {
    id: admin.id,
    username: admin.username,
    displayName: admin.displayName,
    role: admin.role,
    mustChangePassword: admin.mustChangePassword,
  };
}
