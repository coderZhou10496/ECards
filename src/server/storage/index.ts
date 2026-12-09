import "server-only";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { serverEnv } from "@/lib/env";
import { AppError, Errors } from "@/server/utils/errors";

export type StorageObject = { key: string; body: Buffer; contentType: string };

export interface StorageDriver {
  put(object: StorageObject): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

const KEY_PATTERN = /^[a-z0-9/_-]+\.[a-z0-9]{2,5}$/;

/** 本地驱动：仅用于开发与单机验证，生产必须切 OSS（STORAGE_DRIVER=oss） */
class LocalStorageDriver implements StorageDriver {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(/* turbopackIgnore: true */ process.cwd(), baseDir);
  }

  /** 防路径穿越：解析后的绝对路径必须仍在基目录内 */
  private resolve(key: string): string {
    if (!KEY_PATTERN.test(key) || key.includes("..")) {
      throw new AppError("NOT_FOUND", "文件不存在");
    }
    const target = path.resolve(this.baseDir, key);
    if (target !== this.baseDir && !target.startsWith(`${this.baseDir}${path.sep}`)) {
      throw new AppError("NOT_FOUND", "文件不存在");
    }
    return target;
  }

  async put(object: StorageObject): Promise<void> {
    const target = this.resolve(object.key);
    await mkdir(path.dirname(target), { recursive: true });
    // 已存在则拒绝覆盖：对象 Key 随机生成，正常情况不会重复
    if (await this.exists(object.key)) {
      throw Errors.conflict("文件已存在，请重试");
    }
    await writeFile(target, object.body, { flag: "wx" });
  }

  async get(key: string): Promise<Buffer> {
    try {
      return await readFile(this.resolve(key));
    } catch {
      throw new AppError("NOT_FOUND", "文件不存在或已删除");
    }
  }

  async remove(key: string): Promise<void> {
    await rm(this.resolve(key), { force: true });
  }

  async exists(key: string): Promise<boolean> {
    try {
      const info = await stat(this.resolve(key));
      return info.isFile();
    } catch {
      return false;
    }
  }
}

let cached: StorageDriver | null = null;

export function storage(): StorageDriver {
  if (cached) return cached;

  const env = serverEnv();
  if (env.STORAGE_DRIVER === "oss") {
    // OSS 驱动在阶段 6 接入；这里显式失败，避免误以为已生效而把文件写丢
    throw new Error("OSS 存储驱动将在阶段 6 接入，请暂时使用 STORAGE_DRIVER=local");
  }

  cached = new LocalStorageDriver(env.LOCAL_STORAGE_DIR);
  return cached;
}

export { assetContentUrl } from "@/lib/assets";
