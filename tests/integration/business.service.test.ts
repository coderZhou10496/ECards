import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/guard";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import * as assetService from "@/server/services/asset.service";
import * as customerService from "@/server/services/customer.service";
import * as orderService from "@/server/services/order.service";
import * as pageService from "@/server/services/page.service";
import { AppError } from "@/server/utils/errors";
import { ORDER_NO_PATTERN } from "@/server/utils/order-no";
import { SLUG_LENGTH } from "@/server/utils/slug";

/**
 * 阶段 4 业务链路集成测试（真实 PostgreSQL + 真实本地存储）。
 * 覆盖：客户 → 订单（幂等）→ 状态流转 → 网页（一单一页）→ 素材（引用保护）。
 */

const runId = randomBytes(4).toString("hex");
const USERNAME = `it_biz_${runId}`;
const meta = { ip: "127.0.0.1", userAgent: "vitest-integration" };

// 1x1 PNG（真实文件头，用于验证内容嗅探）
const PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000002000154a24f5f0000000049454e44ae426082",
  "hex",
);

let context: AuthContext;
let customerId = "";
let orderId = "";
let pageId = "";

beforeAll(async () => {
  const admin = await prisma.admin.create({
    data: {
      username: USERNAME,
      passwordHash: await hashPassword("It@Biz-2026x"),
      displayName: "业务集成测试",
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  context = { admin, sessionId: "integration-session" };
});

afterAll(async () => {
  // 按外键依赖顺序清理，避免 Restrict 报错
  await prisma.auditLog.deleteMany({ where: { actorId: context.admin.id } });
  await prisma.asset.deleteMany({ where: { customerId } });
  await prisma.customPage.deleteMany({ where: { orderId } });
  await prisma.order.deleteMany({ where: { customerId } });
  await prisma.idempotencyKey.deleteMany({ where: { adminId: context.admin.id } });
  await prisma.customer.deleteMany({ where: { id: customerId } });
  await prisma.admin.delete({ where: { id: context.admin.id } });
  await prisma.$disconnect();
});

describe("客户", () => {
  it("创建客户并按关键词搜索到", async () => {
    const customer = await customerService.createCustomer(
      context,
      { name: `集成客户${runId}`, phone: "13800138000", wechat: "it_wechat", note: "测试备注" },
      meta,
    );
    customerId = customer.id;

    expect(customer.name).toContain(runId);
    expect(customer.phone).toBe("13800138000");

    const list = await customerService.listCustomers(
      { q: `集成客户${runId}` },
      { page: 1, pageSize: 20, skip: 0, take: 20 },
    );
    expect(list.total).toBe(1);
    expect(list.items[0]?.id).toBe(customer.id);
  });

  it("编辑客户并写入操作日志", async () => {
    const updated = await customerService.updateCustomer(
      context,
      customerId,
      { note: "已确认交付时间" },
      meta,
    );
    expect(updated.note).toBe("已确认交付时间");

    const logs = await prisma.auditLog.findMany({
      where: { targetType: "CUSTOMER", targetId: customerId },
      orderBy: { createdAt: "asc" },
    });
    expect(logs.map((log) => log.action)).toEqual(["CUSTOMER_CREATED", "CUSTOMER_UPDATED"]);
  });

  it("内容未变化时拒绝保存", async () => {
    await expect(
      customerService.updateCustomer(context, customerId, { note: "已确认交付时间" }, meta),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

describe("订单与幂等", () => {
  it("创建订单：订单号符合规则、金额为整数分、状态待处理", async () => {
    const result = await orderService.createOrder(
      context,
      { customerId, templateCode: "love-v1", amountCents: 29900, title: "恋爱纪念页" },
      meta,
      null,
    );
    orderId = result.order.id;

    expect(result.replayed).toBe(false);
    expect(result.order.orderNo).toMatch(ORDER_NO_PATTERN);
    expect(result.order.amountCents).toBe(29900);
    expect(result.order.status).toBe("PENDING");
    expect(result.order.page).toBeNull();
  });

  it("同一幂等键重复提交返回首次结果，不产生第二笔订单", async () => {
    const key = `idem-${runId}-a`;
    const payload = { customerId, templateCode: "love-v1", amountCents: 19900, title: "幂等测试订单" };

    const first = await orderService.createOrder(context, payload, meta, key);
    const second = await orderService.createOrder(context, payload, meta, key);

    expect(second.replayed).toBe(true);
    expect(second.order.id).toBe(first.order.id);

    const count = await prisma.order.count({ where: { id: first.order.id } });
    expect(count).toBe(1);
  });

  it("同一幂等键换了请求内容返回 409", async () => {
    const key = `idem-${runId}-b`;
    await orderService.createOrder(context, { customerId, templateCode: "love-v1", amountCents: 100 }, meta, key);

    await expect(
      orderService.createOrder(context, { customerId, templateCode: "love-v1", amountCents: 200 }, meta, key),
    ).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT" });
  });

  it("订单状态按状态机流转并记录 from/to", async () => {
    const detail = await orderService.transitionOrder(
      context,
      orderId,
      { to: "PRODUCING", note: "客户已付款，素材收集中" },
      meta,
    );

    expect(detail.status).toBe("PRODUCING");
    expect(detail.confirmedAt).not.toBeNull();
    expect(detail.nextStatuses).toContain("TO_DELIVER");

    const log = await prisma.auditLog.findFirst({
      where: { targetType: "ORDER", targetId: orderId, action: "ORDER_STATUS_CHANGED" },
      orderBy: { createdAt: "desc" },
    });
    expect(log?.metadata).toMatchObject({ from: "PENDING", to: "PRODUCING" });
  });

  it("非法跳转被服务端拒绝", async () => {
    await expect(
      orderService.transitionOrder(context, orderId, { to: "COMPLETED" }, meta),
    ).rejects.toMatchObject({ code: "INVALID_STATE_TRANSITION" });
  });

  it("金额写入后可按状态筛选查询到", async () => {
    const list = await orderService.listOrders(
      { status: "PRODUCING", customerId },
      { page: 1, pageSize: 20, skip: 0, take: 20 },
    );
    expect(list.total).toBeGreaterThanOrEqual(1);
    expect(list.items.some((item) => item.id === orderId)).toBe(true);
  });
});

describe("网页与素材", () => {
  it("为订单创建网页草稿：slug 22 位、一单一页", async () => {
    const page = await pageService.createPage(
      context,
      {
        orderId,
        title: `集成纪念页${runId}`,
        templateCode: "love-v1",
        partnerA: "小鹿",
        partnerB: "阿屿",
        startDate: "2022-05-20",
        packageDays: 30,
      },
      meta,
    );
    pageId = page.id;

    expect(page.slug).toHaveLength(SLUG_LENGTH);
    expect(page.status).toBe("DRAFT");
    expect(new Date(page.expireAt).getTime()).toBeGreaterThan(Date.now());
    expect(page.template.code).toBe("love-v1");
    expect(page.assets).toHaveLength(0);
  });

  it("同一订单重复建页被拒绝", async () => {
    await expect(
      pageService.createPage(
        context,
        {
          orderId,
          title: "重复页面",
          templateCode: "love-v1",
          partnerA: "小鹿",
          partnerB: "阿屿",
          startDate: "2022-05-20",
          packageDays: 30,
        },
        meta,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("保存合法配置并回读", async () => {
    const config = {
      partnerA: "小鹿",
      partnerB: "阿屿",
      startDate: "2022-05-20",
      letter: "在一起的每一天都值得记录。",
      ending: "愿岁岁平安",
      coverAssetId: null,
      musicAssetId: null,
      photos: [],
      timeline: [{ id: "t1", date: "2022-05-20", title: "在一起", description: "" }],
    };

    const page = await pageService.updatePage(context, pageId, { config }, meta);
    expect((page.config as { timeline: unknown[] }).timeline).toHaveLength(1);
  });

  it("非法配置被拒绝且不落库", async () => {
    await expect(
      pageService.updatePage(context, pageId, { config: { partnerA: "" } }, meta),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const page = await pageService.getPageDetail(pageId);
    expect((page.config as { partnerA: string }).partnerA).toBe("小鹿");
  });

  it("上传图片：服务端嗅探类型、写入元数据与日志", async () => {
    const file = new File([new Uint8Array(PNG_BYTES)], "cover.png", { type: "image/png" });
    const asset = await assetService.uploadAsset(
      context,
      file,
      { kind: "IMAGE", pageId, altText: "封面图" },
      meta,
    );

    expect(asset.kind).toBe("IMAGE");
    expect(asset.mimeType).toBe("image/png");
    expect(asset.contentUrl).toBe(`/api/admin/assets/${asset.id}/content`);

    const content = await assetService.readAssetContent(asset.id);
    expect(content.body.byteLength).toBe(PNG_BYTES.byteLength);
  });

  it("伪造类型（内容不是图片）被拒绝", async () => {
    const fake = new File([new TextEncoder().encode("this is not an image at all")], "fake.png", {
      type: "image/png",
    });

    await expect(
      assetService.uploadAsset(context, fake, { kind: "IMAGE", pageId }, meta),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_MEDIA_TYPE" });
  });

  it("删除被配置引用的素材：自动摘除引用并删除物理文件", async () => {
    const assets = await assetService.listAssets({ pageId });
    const cover = assets[0];
    expect(cover).toBeDefined();

    const current = await pageService.getPageDetail(pageId);
    const config = current.config as Record<string, unknown>;

    await pageService.updatePage(
      context,
      pageId,
      { config: { ...config, coverAssetId: cover!.id } },
      meta,
    );

    // 编辑器里点「删除」即可，不再要求先去配置里移除
    await expect(assetService.deleteAsset(context, cover!.id, meta)).resolves.toEqual({
      deleted: true,
    });

    const after = await pageService.getPageDetail(pageId);
    expect((after.config as Record<string, unknown>).coverAssetId).toBeNull();
    await expect(assetService.readAssetContent(cover!.id)).rejects.toBeInstanceOf(AppError);
  });

  it("从配置里移除的素材在保存后被清理（含物理文件）", async () => {
    const file = new File([new Uint8Array(PNG_BYTES)], "album.png", { type: "image/png" });
    const asset = await assetService.uploadAsset(context, file, { kind: "IMAGE", pageId }, meta);

    const current = await pageService.getPageDetail(pageId);
    const config = current.config as Record<string, unknown>;

    // 先放进相册
    await pageService.updatePage(
      context,
      pageId,
      { config: { ...config, photos: [{ assetId: asset.id, caption: "hi" }] } },
      meta,
    );
    await expect(assetService.readAssetContent(asset.id)).resolves.toBeTruthy();

    // 移出相册并保存 → 素材被清理
    const withPhoto = await pageService.getPageDetail(pageId);
    await pageService.updatePage(
      context,
      pageId,
      { config: { ...(withPhoto.config as Record<string, unknown>), photos: [] } },
      meta,
    );

    await expect(assetService.readAssetContent(asset.id)).rejects.toBeInstanceOf(AppError);
    const remaining = await assetService.listAssets({ pageId });
    expect(remaining.find((item) => item.id === asset.id)).toBeUndefined();
  });

  it("网页配置引用了别的页面的素材会被拒绝", async () => {
    // 先用客户维度上传一张图（未绑定本页）
    const file = new File([new Uint8Array(PNG_BYTES)], "other.png", { type: "image/png" });
    const foreign = await assetService.uploadAsset(
      context,
      file,
      { kind: "IMAGE", customerId },
      meta,
    );

    const current = await pageService.getPageDetail(pageId);
    const config = current.config as Record<string, unknown>;

    await expect(
      pageService.updatePage(
        context,
        pageId,
        { config: { ...config, coverAssetId: foreign.id } },
        meta,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    await assetService.deleteAsset(context, foreign.id, meta);
  });
});
