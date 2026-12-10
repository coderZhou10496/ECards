import { describe, expect, it } from "vitest";
import { AppError, Errors, isAppError } from "@/server/utils/errors";
import { created, fail, ok, withApi } from "@/server/utils/api-response";

describe("错误码与 HTTP 状态映射", () => {
  it("业务错误按规范映射状态码", () => {
    expect(Errors.validation().status).toBe(422);
    expect(Errors.unauthenticated().status).toBe(401);
    expect(Errors.forbidden().status).toBe(403);
    expect(Errors.notFound().status).toBe(404);
    expect(Errors.invalidTransition().status).toBe(409);
    expect(Errors.payloadTooLarge().status).toBe(413);
    expect(Errors.unsupportedMediaType().status).toBe(415);
    expect(Errors.rateLimited().status).toBe(429);
    expect(Errors.internal().status).toBe(500);
  });

  it("isAppError 可区分业务错误与普通异常", () => {
    expect(isAppError(Errors.notFound())).toBe(true);
    expect(isAppError(new Error("boom"))).toBe(false);
    expect(new AppError("CONFLICT", "冲突")).toBeInstanceOf(Error);
  });
});

describe("统一响应结构", () => {
  it("成功响应包含 success/data/message", async () => {
    const response = ok({ id: "abc" });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      data: { id: "abc" },
      message: "操作成功",
    });
  });

  it("创建成功返回 201", async () => {
    const response = created({ id: "abc" }, "创建成功");
    expect(response.status).toBe(201);
  });

  it("业务错误带 details 与 requestId", async () => {
    const response = fail(Errors.validation([{ path: "amountCents", message: "必须为正整数" }]));
    expect(response.status).toBe(422);

    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details).toHaveLength(1);
    expect(body.error.requestId).toBeTruthy();
  });

  it("未知异常只返回通用文案，不泄露内部细节", async () => {
    const response = fail(new Error("connect ECONNREFUSED postgres://user:pass@host"));
    expect(response.status).toBe(500);

    const text = JSON.stringify(await response.json());
    expect(text).toContain("服务暂时不可用");
    expect(text).not.toContain("ECONNREFUSED");
    expect(text).not.toContain("pass@host");
  });

  it("withApi 注入 x-request-id 并捕获异常", async () => {
    const handler = withApi(async () => ok({ ping: true }));
    const response = await handler(new Request("http://localhost/api/ping"), {});
    expect(response.headers.get("x-request-id")).toBeTruthy();

    const failing = withApi(async () => {
      throw Errors.notFound("订单不存在");
    });
    const failed = await failing(new Request("http://localhost/api/admin/orders/x"), {});
    expect(failed.status).toBe(404);
    expect(failed.headers.get("x-request-id")).toBeTruthy();
  });
});
