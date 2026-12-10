import { expect, test } from "@playwright/test";
import { fixtures, login } from "./helpers";

const { admin, slug } = fixtures();

test.describe("恋爱纪念日模板", () => {
  test("未登录访问草稿页：只给失效提示，不下发任何内容", async ({ page }) => {
    await page.goto(`/love/${slug}`);

    await expect(page.getByRole("heading", { name: "这封回忆暂时打不开" })).toBeVisible();
    await expect(page.getByText("阿岛")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "开启专属回忆" })).toHaveCount(0);
  });

  test("预览全流程：封面 → 内容 → 相册翻页 → 音乐 → 无横向溢出", async ({ page, context }) => {
    // context.request 与浏览器共享 Cookie，登录后浏览器直接带会话
    await login(context.request, admin);
    await page.goto(`/love/${slug}?preview=1`);

    // 预览提示与封面
    await expect(page.getByText("预览模式 · 客户不可见")).toBeVisible();
    await expect(page.getByRole("heading", { name: /阿岛/ })).toBeVisible();
    await expect(page.getByText("我们在一起")).toBeVisible();

    await page.getByRole("button", { name: "开启专属回忆" }).click();

    // 三个核心模块
    await expect(page.getByRole("heading", { name: "我们的照片" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "重要时刻" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "写给你" })).toBeVisible();
    // 时间轴里的节点描述与情书正文可能包含同一句话，这里用精确匹配
    await expect(page.getByText("西湖边走了一整夜", { exact: true })).toBeVisible();
    await expect(page.getByText("下一个五年，也一起。")).toBeVisible();

    // 相册：原生滚动 + 按钮翻页同步指示器
    await expect(page.getByText(/^1 \/ 2$/)).toBeVisible();
    await page.getByRole("button", { name: "下一张照片" }).click();
    await expect(page.getByText(/^2 \/ 2$/)).toBeVisible();

    // 音乐：开启封面时已随用户手势自动播放（夹具是 Chromium 可解码的 WAV）
    const pauseButton = page.getByRole("button", { name: "暂停背景音乐" });
    await expect(pauseButton).toHaveAttribute("aria-pressed", "true");

    // 再点一次暂停，按钮与 aria 状态同步
    await pauseButton.click();
    await expect(page.getByRole("button", { name: "播放背景音乐" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // 窄屏不得出现横向溢出
    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth - root.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);

    // 回到封面后封面按钮重新可用
    await page.getByRole("button", { name: "回到封面" }).click();
    await expect(page.getByRole("button", { name: "开启专属回忆" })).toBeVisible();
  });

  test("未登录带 preview=1 也拿不到预览", async ({ page }) => {
    await page.goto(`/love/${slug}?preview=1`);

    await expect(page.getByRole("heading", { name: "这封回忆暂时打不开" })).toBeVisible();
    await expect(page.getByText("预览模式 · 客户不可见")).toHaveCount(0);
  });
});
