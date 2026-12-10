import { defineConfig, devices } from "@playwright/test";

/**
 * 客户展示端 e2e：移动端为主（iPhone 13），另跑一遍桌面视口验证布局。
 * 依赖本地 dev 服务器（已有则复用）与 docker 里的 PostgreSQL。
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    // 移动端视口：iPhone 13 尺寸 + 触摸；使用本机 Chrome 内核，免去额外下载（WebKit 真机验证见文档）
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], browserName: "chromium", channel: "chrome" },
    },
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/admin/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
