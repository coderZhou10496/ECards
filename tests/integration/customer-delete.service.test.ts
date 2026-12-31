import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import * as customerService from "@/server/services/customer.service";
import * as orderService from "@/server/services/order.service";
import { AppError } from "@/server/utils/errors";

/** 客户删除：无订单可软删除并留审计；有订单则 409，避免业务数据悬空。 */

const runId = randomBytes(3).toString("hex");
const meta = { ip: "127.0.0.1", userAgent: "vitest-customer-delete" };

let owner: AuthContext;
let viewer: AuthContext;
let emptyCustomerId = "";
let busyCustomerId = "";
let orderId = "";

beforeAll(async () => {
  const ownerRow = await prisma.admin.create({
    data: {
      username: `it_del_owner_${runId}`,
      passwordHash: await hashPassword("It@Del-2026x"),
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  const viewerRow = await prisma.admin.create({
    data: {
      username: `it_del_viewer_${runId}`,
      passwordHash: await hashPassword("It@Del-2026y"),
      role: "VIEWER",
      mustChangePassword: false,
    },
  });
  owner = { admin: ownerRow, sessionId: "delete-owner-session" };
  viewer = { admin: viewerRow, sessionId: "delete-viewer-session" };

  const empty = await customerService.createCustomer(
    owner,
    { name: `待删除客户${runId}`, phone: undefined, wechat: undefined, note: "无订单" },
    meta,
  );
  emptyCustomerId = empty.id;

  const busy = await customerService.createCustomer(
    owner,
    { name: `有订单客户${runId}`, phone: undefined, wechat: undefined, note: "有订单" },
    meta,
  );
  busyCustomerId = busy.id;

  const created = await orderService.createOrder(
    owner,
    { customerId: busyCustomerId, templateCode: "love-v1", amountCents: 19900, title: "删除保护测试" },
    meta,
    `delete-${runId}`,
  );
  orderId = created.order.id;
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({
    where: { actorId: { in: [owner.admin.id, viewer.admin.id] } },
  });
  await prisma.idempotencyKey.deleteMany({ where: { adminId: owner.admin.id } });
  await prisma.order.deleteMany({ where: { id: orderId } });
  await prisma.customer.deleteMany({ where: { id: { in: [emptyCustomerId, busyCustomerId] } } });
  await prisma.admin.deleteMany({ where: { id: { in: [owner.admin.id, viewer.admin.id] } } });
  await prisma.$disconnect();
});

describe("删除客户", () => {
  it("只读账号没有删除权限", async () => {
    await expect(
      customerService.deleteCustomer(viewer, emptyCustomerId, meta),
    ).rejects.toBeInstanceOf(AppError);
  });

  it("无订单客户可软删除，详情查不到，并记录审计", async () => {
    await expect(customerService.deleteCustomer(owner, emptyCustomerId, meta)).resolves.toEqual({
      deleted: true,
    });

    await expect(customerService.getCustomerDetail(emptyCustomerId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const audit = await prisma.auditLog.findFirst({
      where: { targetId: emptyCustomerId, action: "CUSTOMER_DELETED" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit?.targetType).toBe("CUSTOMER");

    const row = await prisma.customer.findUniqueOrThrow({ where: { id: emptyCustomerId } });
    expect(row.deletedAt).not.toBeNull();
  });

  it("已删除客户再次删除返回不存在", async () => {
    await expect(
      customerService.deleteCustomer(owner, emptyCustomerId, meta),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("有订单的客户拒绝删除，并提示数量", async () => {
    await expect(customerService.deleteCustomer(owner, busyCustomerId, meta)).rejects.toMatchObject(
      { code: "CONFLICT" },
    );

    const row = await prisma.customer.findUniqueOrThrow({ where: { id: busyCustomerId } });
    expect(row.deletedAt).toBeNull();
  });
});
