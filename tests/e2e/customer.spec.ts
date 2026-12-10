import { expect, test } from "@playwright/test";
import { fixtures, login } from "./helpers";

const { admin } = fixtures();

/**
 * 商家后台客户流程：新建不再误报失败、可删除无订单客户。
 * 客户名带时间戳，避免多次运行互相干扰。
 */
test.describe("客户新建与删除", () => {
  test("新建客户成功跳转详情，可停用/恢复，无订单客户可删除", async ({ page }) => {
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

    // 2) 停用：详情页出现「已停用」，默认列表看不到，切到「显示已停用」才出现
    await page.getByRole("button", { name: "停用客户" }).click();
    await page.getByRole("button", { name: "确认停用" }).click();
    await expect(page.getByText("已停用").first()).toBeVisible();

    await page.goto("/admin/customers");
    await expect(page.getByText(name)).toHaveCount(0);

    await page.goto("/admin/customers?archived=1");
    await expect(page.getByText(name)).toBeVisible();

    // 3) 恢复后重新出现在默认列表
    await page.getByText(name).click();
    await page.getByRole("button", { name: "恢复客户" }).click();
    await page.getByRole("button", { name: "确认恢复" }).click();
    await expect(page.getByText("已停用")).toHaveCount(0);

    // 4) 删除需要二次确认，确认后回到列表且不再出现该客户
    await page.getByRole("button", { name: "删除客户" }).click();
    await page.getByRole("button", { name: "确认删除" }).click();

    await expect(page).toHaveURL(/\/admin\/customers$/);
    await expect(page.getByText(name)).toHaveCount(0);
  });
});
