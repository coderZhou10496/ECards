import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import * as customerService from "@/server/services/customer.service";
import * as materialService from "@/server/services/material-collection.service";
import * as orderService from "@/server/services/order.service";
import * as pageService from "@/server/services/page.service";
import { loadLovePage, loadPublicAsset } from "@/server/services/public-page.service";

/**
 * 四套模板全链路集成测试（真实 PostgreSQL + 本地存储）：
 * 订单选模板 → 客户提交资料与照片 → 后台按资料自动生成网页 → 发布 → 公开页与客户照片素材可访问。
 */

const runId = randomBytes(4).toString("hex");
const meta = { ip: "127.0.0.1", userAgent: "vitest-generated-pages" };
const PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000002000154a24f5f0000000049454e44ae426082",
  "hex",
);

let owner: AuthContext;
let adminId = "";
let customerId = "";
const orderIds: string[] = [];
const pageIds: string[] = [];

const CODES = ["love-v4", "love-v5", "confession-v1", "confession-v2"] as const;

function tokenFromUrl(url: string): string {
  const matched = url.match(/\/collect\/([0-9A-Za-z]+)$/);
  if (!matched?.[1]) throw new Error(`链接格式不正确：${url}`);
  return matched[1];
}

beforeAll(async () => {
  const admin = await prisma.admin.create({
    data: {
      username: `it_generated_${runId}`,
      passwordHash: await hashPassword("It@Generated-2026x"),
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  adminId = admin.id;
  owner = { admin, sessionId: "it-generated-session" };

  const customer = await customerService.createCustomer(
    owner,
    { name: `生成测试客户${runId}`, phone: undefined, wechat: undefined, note: "四套模板生成集成测试" },
    meta,
  );
  customerId = customer.id;

  for (const code of CODES) {
    const created = await orderService.createOrder(
      owner,
      { customerId, templateCode: code, amountCents: 29900, title: `生成测试-${code}` },
      meta,
      `generated-${code}-${runId}`,
    );
    orderIds.push(created.order.id);
  }
});

afterAll(async () => {
  for (const pageId of pageIds) {
    await prisma.asset.deleteMany({ where: { pageId } });
  }
  for (const orderId of orderIds) {
    await materialService.purgeOrderMaterialAssets(orderId).catch(() => undefined);
    await prisma.customPage.deleteMany({ where: { orderId } });
    await prisma.materialCollection.deleteMany({ where: { orderId } });
    await prisma.asset.deleteMany({ where: { orderId } });
    await prisma.auditLog.deleteMany({ where: { targetType: "ORDER", targetId: orderId } });
    await prisma.order.deleteMany({ where: { id: orderId } });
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

describe("按客户资料自动生成四套模板网页", () => {
  it.each(CODES)("%s：提交资料后自动生成配置并发布可访问", async (code) => {
    const index = CODES.indexOf(code);
    const orderId = orderIds[index]!;
    const formKey = code.startsWith("love") ? "LOVE" : "PROPOSAL";
    expect((await orderService.getOrderDetail(orderId)).status).toBe("PENDING");

    const collection = await materialService.createOrRefreshMaterialLink(
      owner,
      orderId,
      { expiresInDays: 7 },
      meta,
    );
    const token = tokenFromUrl(collection.url);
    expect(collection.formKey).toBe(formKey);

    const photoIds: string[] = [];
    if (formKey === "LOVE") {
      const first = await materialService.uploadPublicMaterialPhoto(
        token,
        new File([new Uint8Array(PNG_BYTES)], "cover.png", { type: "image/png" }),
      );
      const second = await materialService.uploadPublicMaterialPhoto(
        token,
        new File([new Uint8Array(PNG_BYTES)], "travel.png", { type: "image/png" }),
      );
      photoIds.push(first.id, second.id);
    }

    const submitted = await materialService.submitMaterialCollection(
      token,
      formKey === "LOVE"
        ? {
            yourName: "王女士",
            senderName: `阿岛${code}`,
            recipientName: "小屿",
            importantDate: "2023-05-20",
            firstMeetingDate: "2021-09-01",
            story: "我们是在朋友的生日聚会上认识的。",
            message: "谢谢你出现在我的生活里。",
            timeline: [
              { date: "2022-10-01", title: "第一次一起旅行", description: "" },
              { title: "一起搬进新家", description: "日期记不清了" },
            ],
            ending: "愿我们一直走在彼此身边。",
            accentColor: "香槟金",
            coverPhotoId: photoIds[0],
            photosMeta: [
              {
                photoId: photoIds[0]!,
                group: "travel",
                caption: "第一次一起看海",
                location: "青岛",
                date: "2022-10-01",
              },
              { photoId: photoIds[1]!, group: "daily", caption: "一起做饭" },
            ],
            photoIds,
          }
        : {
            yourName: "王先生",
            senderName: `阿岛${code}`,
            recipientName: "小屿",
            firstMeetingDate: "2021-09-01",
            letterDate: "2026-12-20",
            story: "第一次见面是在朋友的生日聚会上。",
            heartbeatMoments: "你笑起来很好看。\n下雨天你把伞让给了我。",
            message: "认识你之后，很多普通的日子都变得值得期待。我喜欢你。",
            letter: "认识你之后，很多普通的日子都变得值得期待。我想认真地告诉你，我喜欢你。",
            accentColor: "#B76E79",
            photoIds: [],
          },
      meta,
    );
    expect(submitted.state).toBe("SUBMITTED");
    expect((await orderService.getOrderDetail(orderId)).status).toBe("PRODUCING");

    // 不传 templateCode / 姓名 / 日期，完全由订单模板与客户资料自动生成
    const page = await pageService.createPage(
      owner,
      { orderId, packageDays: 30 },
      meta,
    );
    pageIds.push(page.id);
    expect(page.template.code).toBe(code);
    expect(page.slug).toHaveLength(22);

    const configJson = JSON.stringify(page.config);
    expect(configJson).toContain(`阿岛${code}`);
    expect(configJson).toContain("小屿");
    expect(configJson).not.toContain("林屿");
    expect(configJson).not.toContain("苏念");
    if (formKey === "LOVE") {
      expect(configJson).toContain("第一次一起看海");
      expect(configJson).toContain("青岛");
      expect(configJson).toContain(`/api/public/love/${page.slug}/assets/${photoIds[0]}`);
      // 客户照片列表被详情页读到，供编辑器展示与后续重新生成
      expect(page.assets.some((asset) => asset.id === photoIds[0])).toBe(true);
    }

    // 草稿不能访问；发布后公开页可用
    expect(await loadLovePage(page.slug)).toEqual({ kind: "unavailable" });
    await pageService.transitionPageStatus(owner, page.id, { action: "publish" }, meta);
    expect((await orderService.getOrderDetail(orderId)).status).toBe("TO_DELIVER");
    const autoTransitionLog = await prisma.auditLog.findFirst({
      where: { targetType: "ORDER", targetId: orderId, action: "ORDER_STATUS_CHANGED" },
      orderBy: { createdAt: "desc" },
    });
    expect(autoTransitionLog?.metadata).toMatchObject({
      from: "PRODUCING",
      to: "TO_DELIVER",
      auto: true,
    });

    const publicResult = await loadLovePage(page.slug);
    expect(publicResult.kind).toBe("ok");
    if (publicResult.kind === "ok") {
      expect(publicResult.page.templateCode).toBe(code);
      expect(JSON.stringify(publicResult.page.config)).toContain(`阿岛${code}`);
    }

    if (formKey === "LOVE") {
      const asset = await loadPublicAsset(page.slug, photoIds[0]!);
      expect(asset.mimeType).toBe("image/png");
      // 未引用的订单照片（第二张未分组且图库会自动分配，一定被引用；这里仅确认可读）
      await expect(loadPublicAsset(page.slug, "notreferenced000000000")).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    }

    // 重新生成：修改资料后刷新配置，slug 不变
    if (formKey === "LOVE") {
      const updated = await materialService.submitMaterialCollection(
        token,
        {
          yourName: "王女士",
          senderName: `阿岛${code}`,
          recipientName: "小屿",
          importantDate: "2023-05-20",
          story: "更新后的相遇故事：我把伞落在了咖啡馆。",
          message: "更新后的信。",
          photoIds,
        },
        meta,
      );
      expect(updated.revision).toBeGreaterThan(1);
      const regenerated = await pageService.regeneratePageFromMaterial(owner, page.id, meta);
      expect(regenerated.slug).toBe(page.slug);
      expect(JSON.stringify(regenerated.config)).toContain("我把伞落在了咖啡馆");
    }
  });
});


describe("订单纪念日目标与恋爱纪念日网页配置", () => {
  it("新建订单不选默认一周年；选两周年/自定义天数写入网页配置；订单修改后可重新生成", async () => {
    // 1) 明确选择两周年
    const secondOrder = (
      await orderService.createOrder(
        owner,
        {
          customerId,
          templateCode: "love-v4",
          anniversaryUnit: "YEARS",
          anniversaryValue: 2,
          amountCents: 29900,
          title: `周年目标-两周年-${runId}`,
        },
        meta,
        `anniversary-second-${runId}`,
      )
    ).order;
    orderIds.push(secondOrder.id);
    expect(secondOrder.anniversaryTarget).toEqual({ unit: "YEARS", value: 2 });

    // 2) 不传目标默认一周年，后续改为自定义 520 天
    const defaultOrder = (
      await orderService.createOrder(
        owner,
        {
          customerId,
          templateCode: "love-v5",
          amountCents: 29900,
          title: `周年目标-默认-${runId}`,
        },
        meta,
        `anniversary-default-${runId}`,
      )
    ).order;
    orderIds.push(defaultOrder.id);
    expect(defaultOrder.anniversaryTarget).toEqual({ unit: "YEARS", value: 1 });

    const updated = await orderService.updateOrder(
      owner,
      defaultOrder.id,
      { anniversaryUnit: "DAYS", anniversaryValue: 520 },
      meta,
    );
    expect(updated.anniversaryTarget).toEqual({ unit: "DAYS", value: 520 });

    const payload = {
      yourName: "王女士",
      senderName: "阿岛",
      recipientName: "小屿",
      importantDate: "2025-01-13",
      story: "我们在朋友的生日聚会上认识。",
      message: "谢谢你出现。",
      photoIds: [],
    };

    const secondPage = await (async () => {
      const collection = await materialService.createOrRefreshMaterialLink(
        owner,
        secondOrder.id,
        { expiresInDays: 7 },
        meta,
      );
      await materialService.submitMaterialCollection(tokenFromUrl(collection.url), payload, meta);
      const page = await pageService.createPage(owner, { orderId: secondOrder.id, packageDays: 30 }, meta);
      pageIds.push(page.id);
      return page;
    })();
    expect((secondPage.config as { anniversaryTarget?: unknown }).anniversaryTarget).toEqual({
      unit: "YEARS",
      value: 2,
    });

    const defaultCollection = await materialService.createOrRefreshMaterialLink(
      owner,
      defaultOrder.id,
      { expiresInDays: 7 },
      meta,
    );
    await materialService.submitMaterialCollection(
      tokenFromUrl(defaultCollection.url),
      payload,
      meta,
    );
    const defaultPage = await pageService.createPage(
      owner,
      { orderId: defaultOrder.id, packageDays: 30 },
      meta,
    );
    pageIds.push(defaultPage.id);
    expect((defaultPage.config as { anniversaryTarget?: unknown }).anniversaryTarget).toEqual({
      unit: "DAYS",
      value: 520,
    });

    // 订单改为三周年后，重新从客户资料生成会同步更新网页目标
    await orderService.updateOrder(
      owner,
      defaultOrder.id,
      { anniversaryUnit: "YEARS", anniversaryValue: 3 },
      meta,
    );
    const regenerated = await pageService.regeneratePageFromMaterial(owner, defaultPage.id, meta);
    expect((regenerated.config as { anniversaryTarget?: unknown }).anniversaryTarget).toEqual({
      unit: "YEARS",
      value: 3,
    });
  });
});
