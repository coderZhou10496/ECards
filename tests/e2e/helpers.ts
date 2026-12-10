import { readFileSync } from "node:fs";
import path from "node:path";
import type { APIRequestContext } from "@playwright/test";

export type E2eFixtures = {
  admin: { username: string; password: string };
  slug: string;
  expiredSlug: string;
  publishSlug: string;
  publishPageId: string;
  assetIds: Record<string, string>;
  objectKeys: string[];
  customerId: string;
  orderIds: string[];
  pageIds: string[];
};

export function fixtures(): E2eFixtures {
  return JSON.parse(
    readFileSync(path.resolve(process.cwd(), ".playwright/fixtures.json"), "utf8"),
  ) as E2eFixtures;
}

/** 走真实登录接口拿会话 Cookie（同源头必须与 APP_URL 一致，否则 403） */
export async function login(request: APIRequestContext, admin: E2eFixtures["admin"]) {
  const response = await request.post("/api/admin/auth/login", {
    headers: { origin: "http://localhost:3000" },
    data: { username: admin.username, password: admin.password },
  });
  if (!response.ok()) {
    throw new Error(`e2e 登录失败：${response.status()} ${await response.text()}`);
  }
}
