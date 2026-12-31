import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import * as customerService from "@/server/services/customer.service";
import * as orderService from "@/server/services/order.service";
import * as pageService from "@/server/services/page.service";
import { loadLovePage } from "@/server/services/public-page.service";
import { AppError } from "@/server/utils/errors";

/**
 * 阶段 6：网页发布 / 下架 / 归档 / 恢复的集成测试（真实 PostgreSQL）。
 * 关注点：状态机合法性、对外可见性、审计日志、权限、过期网页禁止发布。
 */

const runId = randomBytes(3).toString("hex");
const OWNER_NAME = `it_pub_owner_${runId}`;
const OPERATOR_NAME = `it_pub_op_${runId}`;
const meta = { ip: "127.0.0.1", userAgent: "vitest-publish" };

let owner: AuthContext;
let operator: AuthContext;
let customerId = "";
let orderId = "";
let pageId = "";
let slug = "";

beforeAll(async () => {
  const ownerRow = await prisma.admin.create({
    data: {
      username: OWNER_NAME,
      passwordHash: await hashPassword("It@Pub-2026x"),
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  const operatorRow = await prisma.admin.create({
    data: {
      username: OPERATOR_NAME,
      passwordHash: await hashPassword("It@Pub-2026y"),
      role: "OPERATOR",
      mustChangePassword: false,
    },
  });
  owner = { admin: ownerRow, sessionId: "publish-owner-session" };
  operator = { admin: operatorRow, sessionId: "publish-operator-session" };

  const customer = await customerService.createCustomer(
    owner,
    { name: `发布测试客户${runId}`, phone: undefined, wechat: undefined, note: "发布流程测试" },
    meta,
  );
  customerId = customer.id;

  const created = await orderService.createOrder(
    owner,
    { customerId, templateCode: "love-v1", amountCents: 19900, title: "发布测试订单" },
    meta,
    `publish-${runId}`,
  );
  orderId = created.order.id;

  const page = await pageService.createPage(
    owner,
    {
      orderId,
      title: "发布测试网页",
      templateCode: "love-v1",
      partnerA: "阿岛",
      partnerB: "小屿",
      startDate: "2023-05-20",
      packageDays: 30,
    },
    meta,
  );
  pageId = page.id;
  slug = page.slug;
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({
    where: { actorId: { in: [owner.admin.id, operator.admin.id] } },
  });
  await prisma.idempotencyKey.deleteMany({
    where: { adminId: { in: [owner.admin.id, operator.admin.id] } },
  });
  await prisma.customPage.deleteMany({ where: { orderId } });
  await prisma.order.deleteMany({ where: { customerId } });
  await prisma.customer.deleteMany({ where: { id: customerId } });
  await prisma.admin.deleteMany({ where: { id: { in: [owner.admin.id, operator.admin.id] } } });
  await prisma.$disconnect();
});

describe("网页发布状态机", () => {
  it("新建网页为草稿，客户不可访问", async () => {
    expect(slug).toHaveLength(22);
    await expect(loadLovePage(slug)).resolves.toEqual({ kind: "unavailable" });
  });

  it("发布后客户可访问，并记录发布时间与审计", async () => {
    const page = await pageService.transitionPageStatus(owner, pageId, { action: "publish" }, meta);
    expect(page.status).toBe("PUBLISHED");
    expect(page.publishedAt).not.toBeNull();

    const publicResult = await loadLovePage(slug);
    expect(publicResult.kind).toBe("ok");

    const audit = await prisma.auditLog.findFirst({
      where: { targetId: pageId, action: "PAGE_PUBLISHED" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit?.metadata).toMatchObject({ from: "DRAFT", to: "PUBLISHED" });
  });

  it("重复发布被拒绝（状态机不允许）", async () => {
    await expect(
      pageService.transitionPageStatus(owner, pageId, { action: "publish" }, meta),
    ).rejects.toMatchObject({ code: "INVALID_STATE_TRANSITION" });
  });

  it("下架为草稿后链接立即失效", async () => {
    const page = await pageService.transitionPageStatus(
      owner,
      pageId,
      { action: "unpublish" },
      meta,
    );
    expect(page.status).toBe("DRAFT");
    expect(page.publishedAt).toBeNull();
    await expect(loadLovePage(slug)).resolves.toEqual({ kind: "unavailable" });
  });

  it("归档需要 page:archive：运营账号被拒绝，负责人可执行", async () => {
    await expect(
      pageService.transitionPageStatus(operator, pageId, { action: "archive" }, meta),
    ).rejects.toBeInstanceOf(AppError);

    const page = await pageService.transitionPageStatus(owner, pageId, { action: "archive" }, meta);
    expect(page.status).toBe("ARCHIVED");
  });

  it("恢复为草稿后可再次发布，slug 不变", async () => {
    const restored = await pageService.transitionPageStatus(
      owner,
      pageId,
      { action: "restore" },
      meta,
    );
    expect(restored.status).toBe("DRAFT");
    expect(restored.slug).toBe(slug);

    const published = await pageService.transitionPageStatus(
      owner,
      pageId,
      { action: "publish" },
      meta,
    );
    expect(published.status).toBe("PUBLISHED");
    expect(published.slug).toBe(slug);

    await pageService.transitionPageStatus(owner, pageId, { action: "unpublish" }, meta);
  });

  it("已过期的网页禁止发布", async () => {
    await prisma.customPage.update({
      where: { id: pageId },
      data: { expireAt: new Date(Date.now() - 1000) },
    });

    await expect(
      pageService.transitionPageStatus(owner, pageId, { action: "publish" }, meta),
    ).rejects.toMatchObject({ code: "INVALID_STATE_TRANSITION" });

    await prisma.customPage.update({
      where: { id: pageId },
      data: { expireAt: new Date(Date.now() + 86_400_000) },
    });
  });
});
