import { resolve } from "node:path";
import { config as loadEnv } from "dotenv";
import { defineConfig } from "vitest/config";

loadEnv({ path: ".env.local" });
loadEnv();

// 测试一律走本地磁盘驱动：避免跑一次测试就往真实 OSS Bucket 里写/删对象
process.env.STORAGE_DRIVER = "local";

/**
 * 集成测试：连接真实 PostgreSQL（本地 docker compose 启动的库）。
 * 与单元测试分开执行，避免默认 `npm test` 强依赖数据库。
 * 运行前请确保 `npm run db:up` 且迁移已应用。
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    alias: {
      "server-only": resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
    },
    globalSetup: ["tests/integration/global-setup.ts"],
    reporters: ["default"],
    testTimeout: 30_000,
    // 串行执行，避免多个用例同时写入同一批测试账号
    fileParallelism: false,
    sequence: { concurrent: false },
  },
});
