import "server-only";
import { z } from "zod";
import { Errors } from "./errors";

/**
 * 读取并校验 JSON 请求体。
 * 所有 Route Handler 的输入都视为不可信数据，必须经过这里再进入 service。
 */
export async function readJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw Errors.validation(undefined, "请求体必须是合法的 JSON");
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw Errors.validation(
      parsed.error.issues.map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    );
  }

  return parsed.data;
}

/** 读取并校验查询参数（统一转成普通对象后交给 zod） */
export async function readSearch<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  const url = new URL(request.url);
  const raw: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    raw[key] = value;
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw Errors.validation(
      parsed.error.issues.map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    );
  }

  return parsed.data;
}
