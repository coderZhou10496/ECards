import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import * as customerService from "@/server/services/customer.service";
import * as materialService from "@/server/services/material-collection.service";
import * as orderService from "@/server/services/order.service";
import { resolveAssetDelivery } from "@/server/services/asset.service";
import { AppError } from "@/server/utils/errors";

/**
 * 客户资料收集集成测试（真实 PostgreSQL + 本地存储驱动）：
 * 生成/重新生成/停用链接 → 客户上传/删除照片 → 提交与再次修改 → 确认/重新开放 → 过期与续链。
 */

const runId = randomBytes(4).toString("hex");
const meta = { ip: "127.0.0.1", userAgent: "vitest-integration-material" };

const PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000002000154a24f5f0000000049454e44ae426082",
  "hex",
);

function pngFile(name: string): File {
  return new File([new Uint8Array(PNG_BYTES)], name, { type: "image/png" });
}

function tokenFromUrl(url: string): string {
  const matched = url.match(/\/collect\/([0-9A-Za-z]+)$/);
  if (!matched?.[1]) throw new Error(`链接格式不正确：${url}`);
  return matched[1];
}

let context: AuthContext;
let adminId = "";
let customerId = "";
let orderId = "";
let proposalOrderId = "";

beforeAll(async () => {
  const admin = await prisma.admin.create({
    data: {
      username: `it_material_${runId}`,
      passwordHash: await hashPassword("It@Material-2026x"),
      displayName: "资料收集集成测试",
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  adminId = admin.id;
  context = { admin, sessionId: "integration-material-session" };

  const customer = await customerService.createCustomer(
    context,
    {
      name: `资料客户${runId}`,
      phone: "13800138000",
      wechat: `wechat_${runId}`,
      note: "资料收集集成测试客户",
    },
    meta,
  );
  customerId = customer.id;

  const created = await orderService.createOrder(
    context,
    { customerId, templateCode: "love-v1", amountCents: 29900, title: `资料收集测试${runId}` },
    meta,
    null,
  );
  orderId = created.order.id;
});

afterAll(async () => {
  for (const id of [orderId, proposalOrderId].filter(Boolean)) {
    await materialService.purgeOrderMaterialAssets(id).catch(() => undefined);
    await prisma.auditLog.deleteMany({ where: { targetType: "ORDER", targetId: id } });
    await prisma.materialCollection.deleteMany({ where: { orderId: id } });
    await prisma.asset.deleteMany({ where: { orderId: id } });
    await prisma.order.deleteMany({ where: { id } });
  }
  if (customerId) {
    await prisma.auditLog.deleteMany({ where: { targetType: "CUSTOMER", targetId: customerId } });
    await prisma.customer.deleteMany({ where: { id: customerId } });
  }
  if (adminId) {
    await prisma.auditLog.deleteMany({ where: { actorId: adminId } });
    await prisma.idempotencyKey.deleteMany({ where: { adminId } });
    await prisma.admin.deleteMany({ where: { id: adminId } });
  }
  await prisma.$disconnect();
});

describe("资料收集链接", () => {
  let token = "";

  it("生成链接：随机 token、带展示域绝对地址、订单详情与列表可读到状态", async () => {
    const collection = await materialService.createOrRefreshMaterialLink(
      context,
      orderId,
      { expiresInDays: 7 },
      meta,
    );

    expect(collection.state).toBe("ACTIVE");
    expect(collection.formKey).toBe("LOVE");
    expect(collection.linkExpired).toBe(false);
    expect(collection.data).toBeNull();
    expect(collection.photos).toEqual([]);
    expect(collection.revision).toBe(0);
    expect(collection.url).toMatch(/^https?:\/\/.+\/collect\/[0-9A-Za-z]{32}$/);

    token = tokenFromUrl(collection.url);
    const publicData = await materialService.getPublicMaterialCollection(token);
    expect(publicData?.state).toBe("ACTIVE");
    expect(publicData?.formKey).toBe("LOVE");
    expect(publicData?.customerName).toContain(runId);

    const detail = await orderService.getOrderDetail(orderId);
    expect(detail.materialCollection?.id).toBe(collection.id);
    expect(detail.materialCollection?.state).toBe("ACTIVE");

    const list = await orderService.listOrders(
      { customerId },
      { page: 1, pageSize: 20, skip: 0, take: 20 },
    );
    expect(list.items.find((item) => item.id === orderId)?.materialCollectionState).toBe("ACTIVE");

    const logs = await prisma.auditLog.findMany({
      where: { targetType: "ORDER", targetId: orderId, action: "ORDER_MATERIAL_LINK_CREATED" },
    });
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs[0]?.metadata ?? {})).not.toContain(token);
  });

  it("重新生成：旧链接立即失效，新链接可用，审计标记 regenerated", async () => {
    const oldToken = token;
    const regenerated = await materialService.createOrRefreshMaterialLink(
      context,
      orderId,
      { expiresInDays: 14 },
      meta,
    );
    const newToken = tokenFromUrl(regenerated.url);
    expect(newToken).not.toBe(oldToken);
    expect(await materialService.getPublicMaterialCollection(oldToken)).toBeNull();

    const publicData = await materialService.getPublicMaterialCollection(newToken);
    expect(publicData?.state).toBe("ACTIVE");
    token = newToken;

    const logs = await prisma.auditLog.findMany({
      where: { targetType: "ORDER", targetId: orderId, action: "ORDER_MATERIAL_LINK_CREATED" },
      orderBy: { createdAt: "asc" },
    });
    expect(logs).toHaveLength(2);
    expect(logs[1]?.metadata).toMatchObject({ regenerated: true });
  });

  it("停用链接：客户只看到停用状态、不泄露已填内容，写操作被拒绝；重新生成后恢复", async () => {
    const revoked = await materialService.revokeMaterialLink(context, orderId, meta);
    expect(revoked.state).toBe("REVOKED");
    expect(revoked.revokedAt).not.toBeNull();

    const publicData = await materialService.getPublicMaterialCollection(token);
    expect(publicData?.state).toBe("REVOKED");
    expect(publicData?.data).toBeNull();
    expect(publicData?.photos).toEqual([]);

    await expect(
      materialService.uploadPublicMaterialPhoto(token, pngFile("revoked.png")),
    ).rejects.toMatchObject({ code: "PAGE_UNAVAILABLE" });

    const fresh = await materialService.createOrRefreshMaterialLink(
      context,
      orderId,
      { expiresInDays: 7 },
      meta,
    );
    expect(fresh.state).toBe("ACTIVE");
    expect(fresh.revokedAt).toBeNull();
    token = tokenFromUrl(fresh.url);
  });

  it("照片上传、删除与公开读取：照片归订单，OSS 对象 Key 可按订单定位，删除后不可访问", async () => {
    const first = await materialService.uploadPublicMaterialPhoto(token, pngFile("first.png"));
    const second = await materialService.uploadPublicMaterialPhoto(token, pngFile("second.png"));
    const third = await materialService.uploadPublicMaterialPhoto(token, pngFile("third.png"));

    expect(first.url).toBe(`/api/public/material/${token}/assets/${first.id}`);

    const stored = await prisma.asset.findUnique({ where: { id: first.id } });
    expect(stored?.orderId).toBe(orderId);
    expect(stored?.pageId).toBeNull();
    expect(stored?.uploadedById).toBeNull();
    expect(stored?.objectKey).toMatch(/^orders\/.+\/materials\/\d{14}-[0-9a-f]{16}\.png$/);

    const afterUpload = await materialService.getPublicMaterialCollection(token);
    expect(afterUpload?.photos.map((photo) => photo.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);

    // 公开读取走受控下发，本地驱动为字节流
    const owned = await materialService.resolvePublicMaterialAsset(token, first.id);
    expect(owned.assetId).toBe(first.id);
    const delivery = await resolveAssetDelivery(first.id);
    expect(delivery.mode).toBe("stream");
    if (delivery.mode === "stream") {
      expect(delivery.body.byteLength).toBe(PNG_BYTES.byteLength);
    }

    await materialService.deletePublicMaterialPhoto(token, second.id);
    const afterDelete = await materialService.getPublicMaterialCollection(token);
    expect(afterDelete?.photos.map((photo) => photo.id)).toEqual([first.id, third.id]);
    await expect(
      materialService.resolvePublicMaterialAsset(token, second.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // 上传非图片被拒绝
    const fake = new File([new TextEncoder().encode("not an image")], "fake.png", {
      type: "image/png",
    });
    await expect(materialService.uploadPublicMaterialPhoto(token, fake)).rejects.toMatchObject({
      code: "UNSUPPORTED_MEDIA_TYPE",
    });
  });

  it("提交资料：校验照片归属、按提交顺序排序、再次提交清理未选照片并累加 revision", async () => {
    const publicData = await materialService.getPublicMaterialCollection(token);
    const photos = publicData?.photos ?? [];
    expect(photos).toHaveLength(2);
    const firstId = photos[0]?.id ?? "";
    const thirdId = photos[1]?.id ?? "";

    await expect(
      materialService.submitMaterialCollection(
        token,
        {
          yourName: "小念",
          senderName: "林屿",
          recipientName: "苏念",
          photoIds: ["nonexistentid123456789"],
        },
        meta,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const submitted = await materialService.submitMaterialCollection(
      token,
      {
        yourName: "小念",
        senderName: "林屿",
        recipientName: "苏念",
        importantDate: "2024-05-20",
        story: "我们是在朋友的生日聚会上认识的。",
        message: "谢谢你出现在我的生活里。",
        ending: "愿往后的每一天，都值得纪念。",
        timeline: [
          { date: "2024-05-20", title: "确定关系", description: "一起吃了一顿很普通的晚饭" },
          { date: "2024-10-01", title: "第一次一起旅行", description: "" },
        ],
        musicNote: "某首温柔的纯音乐",
        extraNote: "希望多放旅行时的照片",
        photoIds: [thirdId, firstId],
      },
      meta,
    );

    expect(submitted.state).toBe("SUBMITTED");
    expect(submitted.revision).toBe(1);
    expect(submitted.data).toMatchObject({
      yourName: "小念",
      senderName: "林屿",
      recipientName: "苏念",
      importantDate: "2024-05-20",
      story: "我们是在朋友的生日聚会上认识的。",
      ending: "愿往后的每一天，都值得纪念。",
    });
    expect(submitted.data?.timeline).toEqual([
      { date: "2024-05-20", title: "确定关系", description: "一起吃了一顿很普通的晚饭" },
      { date: "2024-10-01", title: "第一次一起旅行" },
    ]);
    expect(submitted.photos.map((photo) => photo.id)).toEqual([thirdId, firstId]);

    const detail = await orderService.getOrderDetail(orderId);
    expect(detail.materialCollection?.state).toBe("SUBMITTED");
    expect(detail.materialCollection?.data?.message).toBe("谢谢你出现在我的生活里。");
    expect(detail.materialCollection?.photos.map((photo) => photo.id)).toEqual([
      thirdId,
      firstId,
    ]);
    expect(detail.materialCollection?.photos[0]?.contentUrl).toContain("/api/admin/assets/");

    const list = await orderService.listOrders(
      { customerId },
      { page: 1, pageSize: 20, skip: 0, take: 20 },
    );
    expect(list.items.find((item) => item.id === orderId)?.materialCollectionState).toBe(
      "SUBMITTED",
    );

    // 再次上传一张后重新提交，不选旧 thirdId → thirdId 被软删，新图排到第一
    const fourth = await materialService.uploadPublicMaterialPhoto(token, pngFile("fourth.png"));
    const resubmitted = await materialService.submitMaterialCollection(
      token,
      {
        yourName: "小念",
        senderName: "林屿",
        recipientName: "苏念",
        importantDate: "2024-05-20",
        story: "更新后的故事：我们第一次一起去看海。",
        message: "想和你去更多地方。",
        photoIds: [fourth.id, firstId],
      },
      meta,
    );

    expect(resubmitted.revision).toBe(2);
    expect(resubmitted.data?.story).toBe("更新后的故事：我们第一次一起去看海。");
    expect(resubmitted.data?.musicNote).toBeUndefined();
    expect(resubmitted.photos.map((photo) => photo.id)).toEqual([fourth.id, firstId]);

    const removed = await prisma.asset.findUnique({ where: { id: thirdId } });
    expect(removed?.deletedAt).not.toBeNull();
    expect((await prisma.asset.findUnique({ where: { id: fourth.id } }))?.sortOrder).toBe(0);
    expect((await prisma.asset.findUnique({ where: { id: firstId } }))?.sortOrder).toBe(1);

    const logs = await prisma.auditLog.findMany({
      where: { targetType: "ORDER", targetId: orderId, action: "ORDER_MATERIAL_SUBMITTED" },
      orderBy: { createdAt: "asc" },
    });
    expect(logs).toHaveLength(2);
    expect(logs[1]?.metadata).toMatchObject({ revision: 2, photoCount: 2 });
    expect(logs[1]?.actorName).toContain("（客户）");
    expect(JSON.stringify(logs[1]?.metadata ?? {})).not.toContain("谢谢你");
  });

  it("确认资料后客户只读且不可修改；重新开放后可再次提交", async () => {
    const publicData = await materialService.getPublicMaterialCollection(token);
    const photos = publicData?.photos ?? [];
    const [fourthId, firstId] = [photos[0]?.id ?? "", photos[1]?.id ?? ""];

    const confirmed = await materialService.updateMaterialCollectionStatus(
      context,
      orderId,
      "confirm",
      meta,
    );
    expect(confirmed.state).toBe("CONFIRMED");
    expect(confirmed.confirmedAt).not.toBeNull();

    const publicConfirmed = await materialService.getPublicMaterialCollection(token);
    expect(publicConfirmed?.state).toBe("CONFIRMED");
    expect(publicConfirmed?.data?.senderName).toBe("林屿");
    expect(publicConfirmed?.photos).toHaveLength(2);

    await expect(
      materialService.uploadPublicMaterialPhoto(token, pngFile("blocked.png")),
    ).rejects.toMatchObject({ code: "INVALID_STATE_TRANSITION" });
    await expect(
      materialService.deletePublicMaterialPhoto(token, fourthId),
    ).rejects.toMatchObject({ code: "INVALID_STATE_TRANSITION" });
    await expect(
      materialService.submitMaterialCollection(
        token,
        {
          yourName: "小念",
          senderName: "林屿",
          recipientName: "苏念",
          photoIds: [fourthId, firstId],
        },
        meta,
      ),
    ).rejects.toMatchObject({ code: "INVALID_STATE_TRANSITION" });
    await expect(
      materialService.createOrRefreshMaterialLink(context, orderId, {}, meta),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const reopened = await materialService.updateMaterialCollectionStatus(
      context,
      orderId,
      "reopen",
      meta,
    );
    expect(reopened.state).toBe("SUBMITTED");
    expect(reopened.confirmedAt).toBeNull();

    const third = await materialService.submitMaterialCollection(
      token,
      {
        yourName: "小念",
        senderName: "林屿",
        recipientName: "苏念",
        importantDate: "2024-05-20",
        story: "重新开放后补充的故事。",
        message: "愿往后的每一天都值得纪念。",
        photoIds: [fourthId, firstId],
      },
      meta,
    );
    expect(third.state).toBe("SUBMITTED");
    expect(third.revision).toBe(3);
    expect(third.data?.message).toBe("愿往后的每一天都值得纪念。");
  });

  it("链接过期：客户侧不返回资料与照片且写操作被拒绝；后台仍看到已提交与链接过期标记；重新生成可恢复", async () => {
    await prisma.materialCollection.update({
      where: { orderId },
      data: { tokenExpiresAt: new Date(Date.now() - 1000) },
    });

    const expiredPublic = await materialService.getPublicMaterialCollection(token);
    expect(expiredPublic?.state).toBe("EXPIRED");
    expect(expiredPublic?.data).toBeNull();
    expect(expiredPublic?.photos).toEqual([]);

    const adminView = await materialService.getOrderMaterialCollection(orderId);
    expect(adminView?.formKey).toBe("LOVE");
    expect(adminView?.state).toBe("SUBMITTED");
    expect(adminView?.linkExpired).toBe(true);
    expect(adminView?.data?.story).toBe("重新开放后补充的故事。");
    expect(adminView?.photos).toHaveLength(2);

    const photosBefore = adminView?.photos ?? [];
    const firstPhotoId = photosBefore[0]?.id ?? "";
    await expect(
      materialService.submitMaterialCollection(
        token,
        {
          yourName: "小念",
          senderName: "林屿",
          recipientName: "苏念",
          photoIds: [firstPhotoId],
        },
        meta,
      ),
    ).rejects.toMatchObject({ code: "PAGE_EXPIRED" });
    await expect(
      materialService.resolvePublicMaterialAsset(token, firstPhotoId),
    ).rejects.toMatchObject({ code: "PAGE_EXPIRED" });

    const renewed = await materialService.createOrRefreshMaterialLink(
      context,
      orderId,
      { expiresInDays: 7 },
      meta,
    );
    expect(renewed.state).toBe("SUBMITTED");
    expect(renewed.linkExpired).toBe(false);
    const newToken = tokenFromUrl(renewed.url);
    const publicAgain = await materialService.getPublicMaterialCollection(newToken);
    expect(publicAgain?.state).toBe("SUBMITTED");
    expect(publicAgain?.data?.story).toBe("重新开放后补充的故事。");
    expect(publicAgain?.photos).toHaveLength(2);
  });

  it("客户已提交资料：同主题内可更换风格模板，跨主题更换被拒绝", async () => {
    const switched = await orderService.updateOrder(
      context,
      orderId,
      { templateCode: "love-v2" },
      meta,
    );
    expect(switched.template?.code).toBe("love-v2");
    expect(switched.template?.formKey).toBe("LOVE");
    const collection = await materialService.getOrderMaterialCollection(orderId);
    expect(collection?.formKey).toBe("LOVE");
    expect(collection?.data?.story).toBe("重新开放后补充的故事。");

    await expect(
      orderService.updateOrder(context, orderId, { templateCode: "confession-v1" }, meta),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("恋爱表白订单：生成 PROPOSAL 资料链接，表白正文必填且不接收纪念日/时间轴", async () => {
    const created = await orderService.createOrder(
      context,
      {
        customerId,
        templateCode: "confession-v1",
        amountCents: 39900,
        title: `恋爱表白测试${runId}`,
      },
      meta,
      null,
    );
    proposalOrderId = created.order.id;
    expect(created.order.template).toMatchObject({
      code: "confession-v1",
      formKey: "PROPOSAL",
    });

    const link = await materialService.createOrRefreshMaterialLink(
      context,
      proposalOrderId,
      { expiresInDays: 7 },
      meta,
    );
    expect(link.formKey).toBe("PROPOSAL");
    const proposalToken = tokenFromUrl(link.url);
    const publicBefore = await materialService.getPublicMaterialCollection(proposalToken);
    expect(publicBefore?.formKey).toBe("PROPOSAL");

    await expect(
      materialService.submitMaterialCollection(
        proposalToken,
        {
          yourName: "小屿",
          senderName: "林屿",
          recipientName: "苏念",
          message: "   ",
          importantDate: "2024-05-20",
          photoIds: [],
        },
        meta,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const submitted = await materialService.submitMaterialCollection(
      proposalToken,
      {
        yourName: "小屿",
        senderName: "林屿",
        recipientName: "苏念",
        message: "认识你之后，很多普通的日子都变得值得期待。",
        story: "第一次见面是在咖啡馆。",
        importantDate: "2024-05-20",
        timeline: [{ date: "2024-05-20", title: "不应被保存", description: "" }],
        photoIds: [],
      },
      meta,
    );
    expect(submitted.state).toBe("SUBMITTED");
    expect(submitted.formKey).toBe("PROPOSAL");
    expect(submitted.data?.message).toBe("认识你之后，很多普通的日子都变得值得期待。");
    expect(submitted.data?.importantDate).toBeUndefined();
    expect(submitted.data?.timeline).toBeUndefined();

    const adminView = await materialService.getOrderMaterialCollection(proposalOrderId);
    expect(adminView?.formKey).toBe("PROPOSAL");
    expect(adminView?.data?.story).toBe("第一次见面是在咖啡馆。");

    await expect(
      orderService.updateOrder(context, proposalOrderId, { templateCode: "love-v1" }, meta),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("错误码是统一的 AppError，不泄露内部异常", async () => {
    await expect(
      materialService.submitMaterialCollection(
        "invalid-token-shape",
        { yourName: "a", senderName: "b", recipientName: "c", photoIds: [] },
        meta,
      ),
    ).rejects.toBeInstanceOf(AppError);
  });
});