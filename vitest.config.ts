import { resolve } from "node:path";
import { config as loadEnv } from "dotenv";
import { defineConfig } from "vitest/config";

// 服务端模块依赖环境变量，测试前显式加载（.env.local 优先）
loadEnv({ path: ".env.local" });
loadEnv();

// 测试一律走本地磁盘驱动：避免跑一次测试就往真实 OSS Bucket 里写/删对象
process.env.STORAGE_DRIVER = "local";

export default defineConfig({
  // 直接使用 Vite 内置的 tsconfig paths 解析（替代 vite-tsconfig-paths）
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    // 服务端模块使用 server-only 守卫，测试环境下替换为空模块
    alias: {
      "server-only": resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
    },
    reporters: ["default"],
    testTimeout: 20_000,
  },
});
