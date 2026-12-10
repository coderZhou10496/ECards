import "server-only";
import OSS from "ali-oss";
import { AppError, Errors } from "@/server/utils/errors";
import type { StorageDriver, StorageObject } from "@/server/storage";

/**
 * 阿里云 OSS 驱动（私有 Bucket）。
 * 访问策略：Bucket 不开放公共读，文件只通过服务端受控代理下发
 * （/api/admin/assets/:id/content 与 /api/public/love/:slug/assets/:assetId），
 * 因此掌握对象 Key 也无法绕过网页有效期。需要直接外链时再启用 static 域 + 签名 URL。
 */
export type OssConfig = {
  region: string;
  bucket: string;
  accessKeyId: string;
  accessKeySecret: string;
  endpoint?: string;
};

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
      await this.client.put(object.key, object.body, {
        mime: object.contentType,
        headers: { "x-oss-forbid-overwrite": "true" },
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
}
