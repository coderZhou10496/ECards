import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import * as customerService from "@/server/services/customer.service";
import * as orderService from "@/server/services/order.service";
import { AppError } from "@/server/utils/errors";

/**
 * 客户停用（归档）：默认列表隐藏、下拉不出现、禁止新建订单，数据与网页全部保留，可恢复。
 */

const runId = randomBytes(3).toString("hex");
const meta = { ip: "127.0.0.1", userAgent: "vitest-customer-archive" };
const pagination = { page: 1, pageSize: 50, skip: 0, take: 50 };

let owner: AuthContext;
let viewer: AuthContext;
let customerId = "";
const customerName = `停用测试客户${runId}`;

beforeAll(async () => {
  const ownerRow = await prisma.admin.create({
    data: {
      username: `it_arc_owner_${runId}`,
      passwordHash: await hashPassword("It@Arc-2026x"),
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  const viewerRow = await prisma.admin.create({
    data: {
      username: `it_arc_viewer_${runId}`,
      passwordHash: await hashPassword("It@Arc-2026y"),
      role: "VIEWER",
      mustChangePassword: false,
    },
  });
  owner = { admin: ownerRow, sessionId: "archive-owner-session" };
  viewer = { admin: viewerRow, sessionId: "archive-viewer-session" };

  const customer = await customerService.createCustomer(
    owner,
    { name: customerName, phone: undefined, wechat: undefined, note: "停用流程" },
    meta,
  );
  customerId = customer.id;
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({
    where: { actorId: { in: [owner.admin.id, viewer.admin.id] } },
  });
  await prisma.idempotencyKey.deleteMany({
    where: { adminId: { in: [owner.admin.id, viewer.admin.id] } },
  });
  await prisma.order.deleteMany({ where: { customerId } });
  await prisma.customer.deleteMany({ where: { id: customerId } });
  await prisma.admin.deleteMany({ where: { id: { in: [owner.admin.id, viewer.admin.id] } } });
  await prisma.$disconnect();
});

describe("停用客户", () => {
  it("只读账号无权停用", async () => {
    await expect(
      customerService.setCustomerArchived(viewer, customerId, true, meta),
    ).rejects.toBeInstanceOf(AppError);
  });

  it("停用后从列表与下拉隐藏，但详情仍可查看", async () => {
    const archived = await customerService.setCustomerArchived(owner, customerId, true, meta);
    expect(archived.archivedAt).not.toBeNull();

    const visible = await customerService.listCustomers({ q: customerName }, pagination);
    expect(visible.total).toBe(0);

    const withArchived = await customerService.listCustomers(
      { q: customerName, includeArchived: true },
      pagination,
    );
    expect(withArchived.total).toBe(1);

    const options = await customerService.listCustomerOptions();
    expect(options.some((item) => item.id === customerId)).toBe(false);

    const detail = await customerService.getCustomerDetail(customerId);
    expect(detail.archivedAt).not.toBeNull();

    const audit = await prisma.auditLog.findFirst({
      where: { targetId: customerId, action: "CUSTOMER_ARCHIVED" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit).not.toBeNull();
  });

  it("停用客户不能新建订单", async () => {
    await expect(
      orderService.createOrder(
        owner,
        { customerId, templateCode: "love-v1", amountCents: 19900, title: "停用客户订单" },
        meta,
        `archive-${runId}`,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("重复停用被拒绝", async () => {
    await expect(
      customerService.setCustomerArchived(owner, customerId, true, meta),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("恢复后列表可见，可正常下单", async () => {
    const restored = await customerService.setCustomerArchived(owner, customerId, false, meta);
    expect(restored.archivedAt).toBeNull();

    const visible = await customerService.listCustomers({ q: customerName }, pagination);
    expect(visible.total).toBe(1);

    const created = await orderService.createOrder(
      owner,
      { customerId, templateCode: "love-v1", amountCents: 19900, title: "恢复后订单" },
      meta,
      `archive-restore-${runId}`,
    );
    expect(created.order.status).toBe("PENDING");
  });
});
