import { expect, test } from "@playwright/test";
import { fixtures, login } from "./helpers";

const { admin, publishSlug, publishPageId } = fixtures();

/**
 * 阶段 6：网页发布 / 下架 / 归档 / 恢复的真实链路。
 * 用独立的 DRAFT 网页夹具，避免与其它用例的草稿页状态互相干扰。
 */
test.describe("网页发布与二维码", () => {
  test("发布后客户可访问，下架/归档后立即失效，恢复需重新发布", async ({ page, browser }) => {
    await login(page.request, admin);
    await page.goto(`/admin/pages/${publishPageId}`);

    const badge = page.locator("header").getByText(/草稿|已发布|已归档/);
    await expect(badge).toHaveText("草稿");

    // 1) 发布：二次确认后状态变为已发布，并出现客户链接与二维码
    await page.getByRole("button", { name: "发布", exact: true }).click();
    await page.getByRole("button", { name: "确认发布" }).click();
    await expect(badge).toHaveText("已发布");
    await expect(page.getByAltText("客户访问二维码")).toBeVisible();
    await expect(page.getByText(`/love/${publishSlug}`).first()).toBeVisible();

    // 2) 未登录访客能打开客户页
    const guestContext = await browser.newContext();
    const guest = await guestContext.newPage();
    await guest.goto(`/love/${publishSlug}`);
    await expect(guest.getByRole("button", { name: "开启专属回忆" })).toBeVisible();

    // 3) 二维码下载需要登录，未登录被拒
    const anonymousQr = await guestContext.request.get(
      `/api/admin/pages/${publishPageId}/qrcode?size=512`,
    );
    expect(anonymousQr.status()).toBe(401);

    const qr = await page.request.get(`/api/admin/pages/${publishPageId}/qrcode?size=512`);
    expect(qr.status()).toBe(200);
    expect(qr.headers()["content-type"]).toContain("image/png");
    expect((await qr.body()).byteLength).toBeGreaterThan(1000);

    // 4) 下架为草稿：客户页立即失效（服务端跳转 /unavailable）
    await page.getByRole("button", { name: "下架为草稿", exact: true }).click();
    await page.getByRole("button", { name: "确认下架为草稿" }).click();
    await expect(badge).toHaveText("草稿");

    await guest.goto(`/love/${publishSlug}`);
    await expect(guest.getByRole("heading", { name: "这封回忆暂时打不开" })).toBeVisible();
    await expect(guest.getByRole("button", { name: "开启专属回忆" })).toHaveCount(0);

    // 5) 归档：链接失效，且只能「恢复为草稿」，不能直接发布
    await page.getByRole("button", { name: "归档", exact: true }).click();
    await page.getByRole("button", { name: "确认归档" }).click();
    await expect(badge).toHaveText("已归档");
    await expect(page.getByRole("button", { name: "恢复为草稿" })).toBeVisible();
    await expect(page.getByRole("button", { name: "发布", exact: true })).toHaveCount(0);

    // 6) 恢复为草稿：slug 与二维码地址不变，但仍不可公开访问
    await page.getByRole("button", { name: "恢复为草稿" }).click();
    await page.getByRole("button", { name: "确认恢复为草稿" }).click();
    await expect(badge).toHaveText("草稿");
    await expect(page.getByText(`/love/${publishSlug}`).first()).toBeVisible();

    await guest.goto(`/love/${publishSlug}`);
    await expect(guest.getByRole("heading", { name: "这封回忆暂时打不开" })).toBeVisible();

    await guestContext.close();
  });
});
