import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";
import type { Prisma } from "@/server/db/generated/client";
import { loadLovePage, loadPublicAsset } from "@/server/services/public-page.service";
import { AppError } from "@/server/utils/errors";
import { generateSlug } from "@/server/utils/slug";
import type { PageStatusKey } from "@/types/api";

/**
 * 阶段 5 展示端访问判定集成测试（真实 PostgreSQL）。
 * 覆盖：草稿/暂停/归档不可用、已发布未到期可看、已到期拦截、预览旁路、素材白名单。
 */

const runId = randomBytes(4).toString("hex");

let adminId = "";
let customerId = "";
let orderId = "";
let templateId = "";
let versionId = "";
let pageId = "";
let pageSlug = "";
let coverAssetId = "";
let photoAssetId = "";
let deletedAssetId = "";
let extraAssetId = "";

const DAY = 86_400_000;
const future = () => new Date(Date.now() + 30 * DAY);
const past = () => new Date(Date.now() - DAY);

function config(assetIds: { cover: string; photo: string; deleted: string }) {
  return {
    partnerA: "阿岛",
    partnerB: "小屿",
    startDate: "2023-05-20",
    letter: "第一年的春天，我们在西湖边走了一整夜。",
    ending: "下一个五年，也一起。",
    coverAssetId: assetIds.cover,
    musicAssetId: null,
    photos: [
      { assetId: assetIds.photo, caption: "第一次旅行" },
      { assetId: assetIds.deleted, caption: "已删除的照片" },
    ],
    timeline: [
      { id: "t1", date: "2023-05-20", title: "在一起", description: "西湖边" },
      { id: "t2", date: "2024-05-20", title: "一周年", description: "" },
    ],
  };
}

async function setPage(data: {
  status?: PageStatusKey;
  expireAt?: Date;
  deletedAt?: Date | null;
  config?: Prisma.InputJsonValue;
}) {
  await prisma.customPage.update({ where: { id: pageId }, data });
}

beforeAll(async () => {
  const admin = await prisma.admin.create({
    data: {
      username: `it_pub_${runId}`,
      passwordHash: await hashPassword("It@Pub-2026x"),
      displayName: "展示端集成测试",
      role: "OWNER",
      mustChangePassword: false,
    },
  });
  adminId = admin.id;

  const customer = await prisma.customer.create({ data: { name: `展示端测试客户 ${runId}` } });
  customerId = customer.id;

  const order = await prisma.order.create({
    data: { orderNo: `SYTEST${runId.toUpperCase()}`, customerId, amountCents: 19900 },
  });
  orderId = order.id;

  const template = await prisma.template.findUniqueOrThrow({
    where: { code: "love-v1" },
    include: { versions: true },
  });
  const version = template.versions[0];
  if (!version) throw new Error("缺少 love-v1 模板版本，请先初始化模板数据");
  templateId = template.id;
  versionId = version.id;

  pageSlug = generateSlug();
  const page = await prisma.customPage.create({
    data: {
      slug: pageSlug,
      title: "阿岛 & 小屿",
      orderId,
      customerId,
      templateId,
      templateVersionId: versionId,
      status: "DRAFT",
      expireAt: future(),
      config: {},
    },
  });
  pageId = page.id;

  const assets = await prisma.asset.createManyAndReturn({
    data: [
      {
        pageId,
        customerId,
        kind: "IMAGE",
        bucket: "local",
        objectKey: `it/${runId}-cover.png`,
        mimeType: "image/png",
        sizeBytes: 68,
      },
      {
        pageId,
        customerId,
        kind: "IMAGE",
        bucket: "local",
        objectKey: `it/${runId}-photo.png`,
        mimeType: "image/png",
        sizeBytes: 68,
      },
      {
        pageId,
        customerId,
        kind: "IMAGE",
        bucket: "local",
        objectKey: `it/${runId}-deleted.png`,
        mimeType: "image/png",
        sizeBytes: 68,
        deletedAt: new Date(),
      },
      {
        pageId,
        customerId,
        kind: "IMAGE",
        bucket: "local",
        objectKey: `it/${runId}-extra.png`,
        mimeType: "image/png",
        sizeBytes: 68,
      },
    ],
    select: { id: true, objectKey: true },
  });

  const byKey = (suffix: string) => assets.find((a) => a.objectKey.endsWith(suffix))!.id;
  coverAssetId = byKey("-cover.png");
  photoAssetId = byKey("-photo.png");
  deletedAssetId = byKey("-deleted.png");
  extraAssetId = byKey("-extra.png");

  await setPage({
    config: config({ cover: coverAssetId, photo: photoAssetId, deleted: deletedAssetId }),
  });
});

afterAll(async () => {
  await prisma.asset.deleteMany({ where: { customerId } });
  await prisma.customPage.deleteMany({ where: { orderId } });
  await prisma.order.deleteMany({ where: { customerId } });
  await prisma.customer.deleteMany({ where: { id: customerId } });
  await prisma.auditLog.deleteMany({ where: { actorId: adminId } });
  await prisma.admin.delete({ where: { id: adminId } });
  await prisma.$disconnect();
});

describe("页面访问判定", () => {
  it("草稿对客户不可用", async () => {
    await setPage({ status: "DRAFT", expireAt: future(), deletedAt: null });
    await expect(loadLovePage(pageSlug)).resolves.toEqual({ kind: "unavailable" });
  });

  it("预览可看草稿，且素材走需要鉴权的地址", async () => {
    const result = await loadLovePage(pageSlug, { preview: true });
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    expect(result.page.preview).toBe(true);
    expect(result.page.config.partnerA).toBe("阿岛");
    expect(result.page.assetUrls[coverAssetId]).toBe(`/api/admin/assets/${coverAssetId}/content`);
  });

  it("已发布且未到期可访问，素材只包含被引用且未删除的", async () => {
    await setPage({ status: "PUBLISHED", expireAt: future() });
    const result = await loadLovePage(pageSlug);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    expect(Object.keys(result.page.assetUrls).sort()).toEqual([coverAssetId, photoAssetId].sort());
    expect(result.page.assetUrls[coverAssetId]).toBe(
      `/api/public/love/${pageSlug}/assets/${coverAssetId}`,
    );
    // 未被配置引用的素材不应出现在下发列表里
    expect(result.page.assetUrls[extraAssetId]).toBeUndefined();
    expect(result.page.assetUrls[deletedAssetId]).toBeUndefined();
  });

  it("已发布但超过 expireAt 返回到期", async () => {
    await setPage({ status: "PUBLISHED", expireAt: past() });
    const result = await loadLovePage(pageSlug);
    expect(result.kind).toBe("expired");
  });

  it("状态为 EXPIRED 返回到期", async () => {
    await setPage({ status: "EXPIRED", expireAt: future() });
    const result = await loadLovePage(pageSlug);
    expect(result.kind).toBe("expired");
  });

  it("暂停与归档都不可用", async () => {
    await setPage({ status: "PAUSED", expireAt: future() });
    await expect(loadLovePage(pageSlug)).resolves.toEqual({ kind: "unavailable" });

    await setPage({ status: "ARCHIVED" });
    await expect(loadLovePage(pageSlug)).resolves.toEqual({ kind: "unavailable" });
  });

  it("软删除的页面不可用", async () => {
    await setPage({ status: "PUBLISHED", expireAt: future(), deletedAt: new Date() });
    await expect(loadLovePage(pageSlug)).resolves.toEqual({ kind: "unavailable" });
    await setPage({ deletedAt: null });
  });

  it("slug 形态不合法不查库直接不可用", async () => {
    await expect(loadLovePage("../../etc/passwd")).resolves.toEqual({ kind: "unavailable" });
    await expect(loadLovePage("short")).resolves.toEqual({ kind: "unavailable" });
  });

  it("配置结构损坏按不可用处理，不把半成品放给客户", async () => {
    await setPage({ status: "PUBLISHED", expireAt: future(), config: { partnerA: "只有一个人" } });
    await expect(loadLovePage(pageSlug)).resolves.toEqual({ kind: "unavailable" });

    await setPage({
      config: config({ cover: coverAssetId, photo: photoAssetId, deleted: deletedAssetId }),
    });
  });
});

describe("公开素材读取", () => {
  it("已发布页面下，被引用的素材可读取", async () => {
    await setPage({ status: "PUBLISHED", expireAt: future() });
    const asset = await loadPublicAsset(pageSlug, photoAssetId);
    expect(asset.id).toBe(photoAssetId);
    expect(asset.mimeType).toBe("image/png");
  });

  it("草稿页面即使知道素材 ID 也读不到", async () => {
    await setPage({ status: "DRAFT" });
    await expect(loadPublicAsset(pageSlug, photoAssetId)).rejects.toBeInstanceOf(AppError);
  });

  it("已到期页面读不到素材", async () => {
    await setPage({ status: "PUBLISHED", expireAt: past() });
    await expect(loadPublicAsset(pageSlug, photoAssetId)).rejects.toBeInstanceOf(AppError);
  });

  it("未被配置引用的素材不可通过页面读取", async () => {
    await setPage({ status: "PUBLISHED", expireAt: future() });
    await expect(loadPublicAsset(pageSlug, extraAssetId)).rejects.toBeInstanceOf(AppError);
    await expect(loadPublicAsset(pageSlug, deletedAssetId)).rejects.toBeInstanceOf(AppError);
  });
});
