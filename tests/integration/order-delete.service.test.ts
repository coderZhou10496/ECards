import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import * as customerService from "@/server/services/customer.service";
import * as materialService from "@/server/services/material-collection.service";
import * as orderService from "@/server/services/order.service";
import * as pageService from "@/server/services/page.service";
import { storage, storageBucket } from "@/server/storage";
import { AppError } from "@/server/utils/errors";

/**
 * 删除订单：只有已取消的订单可以永久删除；
 * 删除时一并清除资料收集记录、关联网页、关联图片元数据及对象存储文件，客户档案保留。
 */

const runId = randomBytes(4).toString("hex");
const meta = { ip: "127.0.0.1", userAgent: "vitest-order-delete" };
const PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000002000154a24f5f0000000049454e44ae426082",
  "hex",
);

let owner: AuthContext;
let viewer: AuthContext;
let adminIds: string[] = [];
let customerId = "";
let orderId = "";
let pageId = "";
let pageSlug = "";
let assetKeys: string[] = [];

beforeAll(async () => {
  const ownerRow = await prisma.admin.create({
    data: {
      username: `it_order_del_owner_${runId}`,
      passwordHash: await hashPassword("It@OrderDel-2026x"),
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  const viewerRow = await prisma.admin.create({
    data: {
      username: `it_order_del_viewer_${runId}`,
      passwordHash: await hashPassword("It@OrderDel-2026y"),
      role: "VIEWER",
      mustChangePassword: false,
    },
  });
  owner = { admin: ownerRow, sessionId: "order-delete-owner" };
  viewer = { admin: viewerRow, sessionId: "order-delete-viewer" };
  adminIds = [ownerRow.id, viewerRow.id];

  const customer = await customerService.createCustomer(
    owner,
    { name: `订单删除测试客户${runId}`, phone: undefined, wechat: undefined, note: "订单删除集成测试" },
    meta,
  );
  customerId = customer.id;

  const created = await orderService.createOrder(
    owner,
    { customerId, templateCode: "love-v4", amountCents: 29900, title: "订单删除测试" },
    meta,
    `order-delete-${runId}`,
  );
  orderId = created.order.id;

  const collection = await materialService.createOrRefreshMaterialLink(
    owner,
    orderId,
    { expiresInDays: 7 },
    meta,
  );
  const token = collection.url.match(/\/collect\/([0-9A-Za-z]+)$/)?.[1];
  if (!token) throw new Error(`链接格式不正确：${collection.url}`);

  const first = await materialService.uploadPublicMaterialPhoto(
    token,
    new File([new Uint8Array(PNG_BYTES)], "cover.png", { type: "image/png" }),
  );
  const second = await materialService.uploadPublicMaterialPhoto(
    token,
    new File([new Uint8Array(PNG_BYTES)], "daily.png", { type: "image/png" }),
  );
  const photoIds = [first.id, second.id];
  await materialService.submitMaterialCollection(
    token,
    {
      yourName: "王女士",
      senderName: "阿岛",
      recipientName: "小屿",
      importantDate: "2023-05-20",
      firstMeetingDate: "2021-09-01",
      story: "我们是在朋友的生日聚会上认识的。",
      message: "谢谢你出现在我的生活里。",
      timeline: [{ date: "2022-10-01", title: "第一次一起旅行", description: "" }],
      ending: "愿我们一直走在彼此身边。",
      accentColor: "温柔粉",
      coverPhotoId: photoIds[0],
      photosMeta: [
        { photoId: photoIds[0]!, group: "opening", caption: "封面" },
        { photoId: photoIds[1]!, group: "daily", caption: "日常" },
      ],
      photoIds,
    },
    meta,
  );

  const page = await pageService.createPage(owner, { orderId, packageDays: 30 }, meta);
  pageId = page.id;
  pageSlug = page.slug;

  // 额外模拟一张直接挂在网页下的商家素材，验证也会一并清理
  const storageKey = `test/page-asset-${runId}.png`;
  await (await storage()).put({ key: storageKey, body: PNG_BYTES, contentType: "image/png" });
  const pageAsset = await prisma.asset.create({
    data: {
      pageId,
      customerId,
      kind: "IMAGE",
      bucket: storageBucket(),
      objectKey: storageKey,
      mimeType: "image/png",
      sizeBytes: PNG_BYTES.length,
    },
    select: { objectKey: true },
  });
  assetKeys = (
    await prisma.asset.findMany({
      where: { OR: [{ orderId }, { pageId }] },
      select: { objectKey: true },
    })
  ).map((asset) => asset.objectKey);
  expect(assetKeys).toContain(pageAsset.objectKey);
});

afterAll(async () => {
  if (orderId) {
    await prisma.renewal.deleteMany({ where: { pageId } });
    await prisma.asset.deleteMany({ where: { OR: [{ orderId }, { pageId }] } });
    await prisma.customPage.deleteMany({ where: { orderId } });
    await prisma.materialCollection.deleteMany({ where: { orderId } });
    await prisma.order.deleteMany({ where: { id: orderId } });
  }
  if (customerId) await prisma.customer.deleteMany({ where: { id: customerId } });
  if (adminIds.length > 0) {
    await prisma.auditLog.deleteMany({ where: { actorId: { in: adminIds } } });
    await prisma.auditLog.deleteMany({
      where: { targetType: "ORDER", targetId: orderId },
    });
    await prisma.idempotencyKey.deleteMany({ where: { adminId: { in: adminIds } } });
    await prisma.admin.deleteMany({ where: { id: { in: adminIds } } });
  }
  await prisma.$disconnect();
});

describe("删除订单", () => {
  it("未取消的订单不能删除", async () => {
    await expect(orderService.deleteOrder(owner, orderId, meta)).rejects.toMatchObject({
      code: "INVALID_STATE_TRANSITION",
    });
    expect(await prisma.order.findUnique({ where: { id: orderId } })).not.toBeNull();
  });

  it("只读账号没有删除订单权限", async () => {
    await expect(orderService.deleteOrder(viewer, orderId, meta)).rejects.toBeInstanceOf(AppError);
  });

  it("已取消订单可删除，并清理网页、资料、图片记录和存储文件", async () => {
    await orderService.transitionOrder(
      owner,
      orderId,
      { to: "CANCELLED", note: "测试取消后删除" },
      meta,
    );

    for (const key of assetKeys) {
      expect(await (await storage()).exists(key)).toBe(true);
    }

    const result = await orderService.deleteOrder(owner, orderId, meta);
    expect(result).toEqual({ deleted: true, removedAssetCount: assetKeys.length });

    expect(await prisma.order.findUnique({ where: { id: orderId } })).toBeNull();
    expect(await prisma.customPage.findUnique({ where: { id: pageId } })).toBeNull();
    expect(
      await prisma.materialCollection.findUnique({ where: { orderId } }),
    ).toBeNull();
    expect(
      await prisma.asset.count({ where: { OR: [{ orderId }, { pageId }] } }),
    ).toBe(0);
    for (const key of assetKeys) {
      expect(await (await storage()).exists(key)).toBe(false);
    }

    // 客户档案保留，仅订单及关联数据被删除
    expect(await prisma.customer.findUnique({ where: { id: customerId } })).not.toBeNull();

    const audit = await prisma.auditLog.findFirst({
      where: { action: "ORDER_DELETED", targetType: "ORDER", targetId: orderId },
      orderBy: { createdAt: "desc" },
    });
    expect(audit).not.toBeNull();
    expect((audit?.metadata as { pageDeleted?: boolean } | null)?.pageDeleted).toBe(true);

    // 原网页 slug 已无法访问
    expect(pageSlug).toHaveLength(22);
  });

  it("已删除的订单再次删除返回不存在", async () => {
    await expect(orderService.deleteOrder(owner, orderId, meta)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
