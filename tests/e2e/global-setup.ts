import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

/**
 * Playwright 全局准备：写入一份可预览的草稿页 + 一份已到期页。
 * 独立于产品数据：全部带 e2e 前缀，结束后由 global-teardown 清理。
 */
export default function globalSetup() {
  mkdirSync(path.resolve(process.cwd(), ".playwright"), { recursive: true });
  execFileSync("npx", ["tsx", "tests/e2e/seed.ts"], { stdio: "inherit" });
}
