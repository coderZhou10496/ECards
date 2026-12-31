import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import * as customerService from "@/server/services/customer.service";
import * as orderService from "@/server/services/order.service";
import * as pageService from "@/server/services/page.service";
import { loadLovePage } from "@/server/services/public-page.service";
import { formatDateOnly } from "@/server/utils/datetime";
import { AppError } from "@/server/utils/errors";

/**
 * 网页生效日期排期：创建/修改生效日期、未生效拦截、到期校验。
 * 「未生效」不是第五种状态：状态仍是四态，只由 effectiveFrom 与当前时间推导。
 */

const runId = randomBytes(3).toString("hex");
const meta = { ip: "127.0.0.1", userAgent: "vitest-schedule" };
const DAY = 86_400_000;

let owner: AuthContext;
let customerId = "";
let orderId = "";

function dateOnly(offsetDays: number): string {
  return formatDateOnly(new Date(Date.now() + offsetDays * DAY));
}

beforeAll(async () => {
  const admin = await prisma.admin.create({
    data: {
      username: `it_sched_owner_${runId}`,
      passwordHash: await hashPassword("It@Sched-2026x"),
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  owner = { admin, sessionId: "schedule-owner-session" };

  const customer = await customerService.createCustomer(
    owner,
    { name: `排期测试客户${runId}`, phone: undefined, wechat: undefined, note: "生效日期测试" },
    meta,
  );
  customerId = customer.id;

  const created = await orderService.createOrder(
    owner,
    { customerId, templateCode: "love-v1", amountCents: 19900, title: "排期测试订单" },
    meta,
    `schedule-${runId}`,
  );
  orderId = created.order.id;
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { actorId: owner.admin.id } });
  await prisma.idempotencyKey.deleteMany({ where: { adminId: owner.admin.id } });
  // 本用例会额外建订单，统一按客户维度清理
  await prisma.customPage.deleteMany({ where: { order: { customerId } } });
  await prisma.order.deleteMany({ where: { customerId } });
  await prisma.customer.deleteMany({ where: { id: customerId } });
  await prisma.admin.deleteMany({ where: { id: owner.admin.id } });
  await prisma.$disconnect();
});

describe("网页生效日期", () => {
  it("排到未来的网页发布后返回 notYet，且不泄露内容", async () => {
    const page = await pageService.createPage(
      owner,
      {
        orderId,
        title: "明天开启的网页",
        templateCode: "love-v1",
        partnerA: "阿岛",
        partnerB: "小屿",
        startDate: "2023-05-20",
        packageDays: 30,
        effectiveFrom: dateOnly(1),
      },
      meta,
    );

    const row = await prisma.customPage.findUniqueOrThrow({ where: { id: page.id } });
    expect(formatDateOnly(row.effectiveFrom!)).toBe(dateOnly(1));

    await pageService.transitionPageStatus(owner, page.id, { action: "publish" }, meta);

    const result = await loadLovePage(page.slug);
    expect(result.kind).toBe("notYet");
    if (result.kind === "notYet") {
      expect(formatDateOnly(new Date(result.effectiveFromIso))).toBe(dateOnly(1));
    }

    // 管理员预览不受排期限制
    const preview = await loadLovePage(page.slug, { preview: true });
    expect(preview.kind).toBe("ok");

    // 改成已过去的日期后立即可访问，slug 不变
    const updated = await pageService.updatePage(
      owner,
      page.id,
      { effectiveFrom: dateOnly(-1) },
      meta,
    );
    expect(updated.slug).toBe(page.slug);

    const afterUpdate = await loadLovePage(page.slug);
    expect(afterUpdate.kind).toBe("ok");

    await pageService.transitionPageStatus(owner, page.id, { action: "unpublish" }, meta);
  });

  it("生效日期晚于到期时间时拒绝创建与修改", async () => {
    const expireDate = dateOnly(5);

    // 一单一页：这里单独建订单，避免上一个用例占用同一订单
    const extra = await orderService.createOrder(
      owner,
      { customerId, templateCode: "love-v1", amountCents: 19900, title: "排期校验订单" },
      meta,
      `schedule-invalid-${runId}`,
    );
    const extraOrderId = extra.order.id;
    orderId = extraOrderId;

    await expect(
      pageService.createPage(
        owner,
        {
          orderId,
          title: "非法排期",
          templateCode: "love-v1",
          partnerA: "阿岛",
          partnerB: "小屿",
          startDate: "2023-05-20",
          expireAt: expireDate,
          effectiveFrom: dateOnly(10),
        },
        meta,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const page = await pageService.createPage(
      owner,
      {
        orderId,
        title: "合法排期",
        templateCode: "love-v1",
        partnerA: "阿岛",
        partnerB: "小屿",
        startDate: "2023-05-20",
        expireAt: expireDate,
      },
      meta,
    );

    await expect(
      pageService.updatePage(owner, page.id, { effectiveFrom: dateOnly(20) }, meta),
    ).rejects.toBeInstanceOf(AppError);
  });
});
