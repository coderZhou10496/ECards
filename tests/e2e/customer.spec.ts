import { expect, test } from "@playwright/test";
import { fixtures, login } from "./helpers";

const { admin } = fixtures();

/**
 * 商家后台客户流程：新建不再误报失败、可删除无订单客户。
 * 客户名带时间戳，避免多次运行互相干扰。
 */
test.describe("客户新建与删除", () => {
  test("新建客户成功跳转详情，无订单客户可删除", async ({ page }) => {
    await login(page.request, admin);

    const name = `E2E删除客户${Date.now()}`;

    await page.goto("/admin/customers/new");
    await page.getByLabel("客户称呼").fill(name);
    await page.getByLabel("手机号").fill("13800000000");
    await page.getByRole("button", { name: /保存|创建客户/ }).click();

    // 1) 创建成功后进入详情页，且不出现「操作失败」
    await expect(page).toHaveURL(/\/admin\/customers\/[a-z0-9]+$/);
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect(page.getByText("操作失败，请稍后重试")).toHaveCount(0);

    // 2) 删除需要二次确认，确认后回到列表且不再出现该客户
    await page.getByRole("button", { name: "删除客户" }).click();
    await page.getByRole("button", { name: "确认删除" }).click();

    await expect(page).toHaveURL(/\/admin\/customers$/);
    await expect(page.getByText(name)).toHaveCount(0);
  });
});
