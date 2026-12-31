import "server-only";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { serverEnv } from "@/lib/env";
import { AppError, Errors } from "@/server/utils/errors";

export type StorageObject = {
  key: string;
  body: Buffer;
  contentType: string;
  /** 对象自定义元数据，OSS 上写入 x-oss-meta-*（键值须为 ASCII） */
  metadata?: Record<string, string>;
  /** 对象标签，OSS 上写入 x-oss-tagging，可在控制台按标签筛选 */
  tags?: Record<string, string>;
};

export interface StorageDriver {
  put(object: StorageObject): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  /**
   * 可选能力：生成限时直读地址（OSS 私有 Bucket 签名 URL）。
   * 只用于「读取范围受控」的素材——后端先做完访问判定，再 302 到签名地址，
   * 让图片由 OSS 直接下发，不再占用应用带宽与内存。本地驱动不提供此能力。
   */
  signedUrl?(key: string, ttlSeconds: number): Promise<string>;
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

/** 当前实例使用的 bucket 标识，写入素材元数据便于排障与迁移 */
export function storageBucket(): string {
  const env = serverEnv();
  return env.STORAGE_DRIVER === "oss" ? (env.OSS_BUCKET ?? "oss") : "local";
}

export async function storage(): Promise<StorageDriver> {
  if (cached) return cached;

  const env = serverEnv();
  if (env.STORAGE_DRIVER === "oss") {
    // 环境变量在 env.ts 里已强校验，这里只做装配
    const { OssStorageDriver } = await import("@/server/storage/oss");
    cached = new OssStorageDriver({
      region: env.OSS_REGION ?? "",
      bucket: env.OSS_BUCKET ?? "",
      accessKeyId: env.OSS_ACCESS_KEY_ID ?? "",
      accessKeySecret: env.OSS_ACCESS_KEY_SECRET ?? "",
      ...(env.OSS_ENDPOINT ? { endpoint: env.OSS_ENDPOINT } : {}),
    });
    return cached;
  }

  cached = new LocalStorageDriver(env.LOCAL_STORAGE_DIR);
  return cached;
}

/** 仅测试使用：清空驱动缓存，便于切换 STORAGE_DRIVER 后重新装配 */
export function resetStorageCache(): void {
  cached = null;
}

/**
 * 读取「切换驱动前」留在本地磁盘上的旧对象。
 * 只在素材元数据写着 bucket=local 时才会走到这里，用于 STORAGE_DRIVER 由
 * local 切到 oss 后的过渡期兜底（配合 npm run storage:migrate 迁完即不再命中）。
 */
export async function readLocalObject(key: string): Promise<Buffer> {
  const local = new LocalStorageDriver(serverEnv().LOCAL_STORAGE_DIR);
  return local.get(key);
}

/** 删除本地磁盘上的旧对象（切 OSS 后清理残留，deleteAsset 时调用） */
export async function removeLocalObject(key: string): Promise<void> {
  const local = new LocalStorageDriver(serverEnv().LOCAL_STORAGE_DIR);
  await local.remove(key);
}

export { assetContentUrl } from "@/lib/assets";
