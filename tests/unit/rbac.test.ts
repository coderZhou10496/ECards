import { describe, expect, it } from "vitest";
import { AppError } from "@/server/utils/errors";
import { ROLE_PERMISSIONS, assertPermission, can, permissionsOf } from "@/server/policies/roles";

describe("角色权限矩阵", () => {
  it("OWNER 拥有全部业务与系统权限", () => {
    expect(can("OWNER", "order:transition")).toBe(true);
    expect(can("OWNER", "page:archive")).toBe(true);
    expect(can("OWNER", "template:write")).toBe(true);
    expect(can("OWNER", "setting:manage")).toBe(true);
    expect(can("OWNER", "admin:manage")).toBe(true);
  });

  it("OPERATOR 能做业务但不能动系统与归档", () => {
    expect(can("OPERATOR", "customer:write")).toBe(true);
    expect(can("OPERATOR", "order:transition")).toBe(true);
    expect(can("OPERATOR", "page:publish")).toBe(true);
    expect(can("OPERATOR", "renewal:write")).toBe(true);

    expect(can("OPERATOR", "page:archive")).toBe(false);
    expect(can("OPERATOR", "template:write")).toBe(false);
    expect(can("OPERATOR", "setting:manage")).toBe(false);
    expect(can("OPERATOR", "admin:manage")).toBe(false);
  });

  it("VIEWER 只有读权限", () => {
    expect(permissionsOf("VIEWER")).toEqual(["read"]);
    expect(can("VIEWER", "read")).toBe(true);
    expect(can("VIEWER", "customer:write")).toBe(false);
    expect(can("VIEWER", "page:publish")).toBe(false);
  });

  it("每种角色都至少拥有 read", () => {
    for (const role of ["OWNER", "OPERATOR", "VIEWER"] as const) {
      expect(ROLE_PERMISSIONS[role]).toContain("read");
    }
  });

  it("无权限时抛出 403 业务错误，而不是返回布尔值", () => {
    expect(() => assertPermission("VIEWER", "order:write")).toThrowError(AppError);

    try {
      assertPermission("VIEWER", "order:write");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).status).toBe(403);
      expect((error as AppError).code).toBe("FORBIDDEN");
    }

    expect(() => assertPermission("OWNER", "order:write")).not.toThrow();
  });
});
