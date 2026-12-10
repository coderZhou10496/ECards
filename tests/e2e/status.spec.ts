import { expect, test } from "@playwright/test";
import { fixtures } from "./helpers";

const { slug, expiredSlug, assetIds } = fixtures();

test.describe("访问拦截与状态页", () => {
  test("已到期页面：展示到期提示，不渲染任何客户内容", async ({ page }) => {
    await page.goto(`/love/${expiredSlug}`);

    await expect(page.getByRole("heading", { name: "这封回忆已到期" })).toBeVisible();
    await expect(page.getByText("这一页已经到期。")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "开启专属回忆" })).toHaveCount(0);
  });

  test("随机 slug：展示失效提示", async ({ page }) => {
    await page.goto(`/love/${"a".repeat(22)}`);

    await expect(page.getByRole("heading", { name: "这封回忆暂时打不开" })).toBeVisible();
  });

  test("直达 /expired 与 /unavailable 状态页可正常访问", async ({ page }) => {
    await page.goto("/expired");
    await expect(page.getByRole("heading", { name: "这封回忆已到期" })).toBeVisible();

    await page.goto("/unavailable");
    await expect(page.getByRole("heading", { name: "这封回忆暂时打不开" })).toBeVisible();
  });

  test("草稿页的素材接口对匿名访问返回 404", async ({ request }) => {
    const response = await request.get(`/api/public/love/${slug}/assets/${assetIds.cover}`);
    expect(response.status()).toBe(404);
  });
});
