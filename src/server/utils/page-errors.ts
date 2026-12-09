import "server-only";
import { notFound } from "next/navigation";
import { isAppError } from "./errors";

/**
 * 页面级加载：资源不存在时交给 Next 的 not-found 处理，
 * 而不是把 AppError 冒泡成 500。
 */
export async function loadOrNotFound<T>(loader: () => Promise<T>): Promise<T> {
  try {
    return await loader();
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}
