import "server-only";
import OSS from "ali-oss";
import { AppError, Errors } from "@/server/utils/errors";
import type { StorageDriver, StorageObject } from "@/server/storage";

/**
 * 阿里云 OSS 驱动（私有 Bucket）。
 * 访问策略：Bucket 不开放公共读。图片先经后端鉴权/访问判定，再 302 到限时签名 URL，
 * 由 OSS 直接下发（省钱、省带宽、支持 Range 与 CDN 缓存）；
 * 签名生成失败或素材仍在本地时，退回服务端代理读取。
 */
export type OssConfig = {
  region: string;
  bucket: string;
  accessKeyId: string;
  accessKeySecret: string;
  endpoint?: string;
};

/** 对象 Key 随机且不可变，签名响应可让 OSS/CDN 长缓存，避免重复回源 */
const SIGNED_RESPONSE_HEADERS = {
  "cache-control": "public, max-age=31536000, immutable",
} as const;

function isNotFound(error: unknown): boolean {
  const code = (error as { code?: string }).code ?? "";
  return code === "NoSuchKey" || code === "NoSuchBucket" || code === "NotFound";
}

export class OssStorageDriver implements StorageDriver {
  private readonly client: OSS;

  constructor(config: OssConfig) {
    this.client = new OSS({
      region: config.region,
      bucket: config.bucket,
      accessKeyId: config.accessKeyId,
      accessKeySecret: config.accessKeySecret,
      ...(config.endpoint ? { endpoint: config.endpoint } : {}),
      secure: true,
    });
  }

  async put(object: StorageObject): Promise<void> {
    try {
      // 绑定网页信息：x-oss-meta-* 自定义元数据 + x-oss-tagging 对象标签，便于在 OSS 控制台反查所属网页
      const headers: Record<string, string> = { "x-oss-forbid-overwrite": "true" };
      for (const [name, value] of Object.entries(object.metadata ?? {})) {
        if (value) headers[`x-oss-meta-${name.toLowerCase()}`] = value;
      }
      if (object.tags && Object.keys(object.tags).length > 0) {
        headers["x-oss-tagging"] = new URLSearchParams(object.tags).toString();
      }

      await this.client.put(object.key, object.body, {
        mime: object.contentType,
        headers,
      });
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "FileAlreadyExists") throw Errors.conflict("文件已存在，请重试");
      throw new AppError("INTERNAL_ERROR", "文件上传失败，请稍后重试");
    }
  }

  async get(key: string): Promise<Buffer> {
    try {
      const result = await this.client.get(key);
      return result.content as Buffer;
    } catch (error) {
      if (isNotFound(error)) throw new AppError("NOT_FOUND", "文件不存在或已删除");
      throw new AppError("INTERNAL_ERROR", "文件读取失败，请稍后重试");
    }
  }

  async remove(key: string): Promise<void> {
    try {
      await this.client.delete(key);
    } catch (error) {
      // 删除失败不阻断业务：元数据已软删，对象由清理任务兜底
      if (!isNotFound(error)) throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.client.head(key);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 生成限时 GET 签名地址。expires 为剩余秒数（ali-oss 内部按当前时间相加）。
   * 返回值形如 https://<bucket>.<region>.aliyuncs.com/objects/2026/12/xxx.jpg?Expires=...&Signature=...
   */
  async signedUrl(key: string, ttlSeconds: number): Promise<string> {
    return this.client.signatureUrl(key, {
      expires: ttlSeconds,
      method: "GET",
      response: SIGNED_RESPONSE_HEADERS,
    });
  }
}
