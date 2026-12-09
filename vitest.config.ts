import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // 直接使用 Vite 内置的 tsconfig paths 解析（替代 vite-tsconfig-paths）
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // 服务端模块使用 server-only 守卫，测试环境下替换为空模块
    alias: {
      "server-only": resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
    },
    reporters: ["default"],
    testTimeout: 20_000,
  },
});
