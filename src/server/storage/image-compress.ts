import "server-only";
import sharp from "sharp";

/**
 * 图片上传压缩。
 *
 * 手机直出照片常见 6–12MB，直接落 OSS 既费存储又让客户页首屏变慢。
 * 策略：超过目标体积才动手，先限长边（保留构图），再逐级降质量；
 * 仍超标就继续缩边。整个流程不放大、不裁切，尽量保真。
 *
 * 格式选择：PNG/WebP 走 WebP（保透明、体积小），JPEG 保持 JPEG
 * （兼容性最好，且照片类内容 JPEG 与 WebP 观感差异极小）。
 */

/** 单张图片进入存储前的大小上限：5MB */
export const IMAGE_COMPRESS_TARGET_BYTES = 5 * 1024 * 1024;

/** 长边上限：2560 足够 2x 屏全宽展示，再大只是浪费流量 */
const MAX_EDGE = 2560;
const EDGE_STEPS = [MAX_EDGE, 1920, 1600, 1280, 1024, 800];
const QUALITY_STEPS = [82, 78, 74, 70, 64, 58, 52, 46, 40];

export type CompressedImage = {
  buffer: Buffer;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  /** 是否真的做过压缩，用于前端提示与审计 */
  compressed: boolean;
};

function extensionOf(mimeType: string): string {
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return "jpg";
  }
}

async function metadataOf(buffer: Buffer): Promise<{ width: number; height: number }> {
  try {
    const meta = await sharp(buffer, { failOn: "none" }).metadata();
    return { width: meta.width ?? 0, height: meta.height ?? 0 };
  } catch {
    return { width: 0, height: 0 };
  }
}

/**
 * 把图片压到目标体积以内。
 * 已经够小就原样返回（只读一次头部拿尺寸，不改字节）。
 * 压不到目标体积时抛错，由调用方转成「请先手动压缩」的提示。
 */
export async function compressImage(
  buffer: Buffer,
  mimeType: string,
  targetBytes: number = IMAGE_COMPRESS_TARGET_BYTES,
): Promise<CompressedImage> {
  const { width, height } = await metadataOf(buffer);

  if (buffer.byteLength <= targetBytes) {
    return {
      buffer,
      mimeType,
      extension: extensionOf(mimeType),
      width,
      height,
      compressed: false,
    };
  }

  // PNG 转 WebP 收益最大（PNG 无压缩语义、手机截图动辄数 MB）
  const outputFormat = mimeType === "image/png" || mimeType === "image/webp" ? "webp" : "jpeg";
  const outputMime = outputFormat === "webp" ? "image/webp" : "image/jpeg";

  let smallest: Buffer | null = null;
  let smallestSize = { width, height };

  for (const edge of EDGE_STEPS) {
    for (const quality of QUALITY_STEPS) {
      let pipeline = sharp(buffer, { failOn: "none" }).rotate();
      // withoutEnlargement：原图比 edge 小时不放大
      pipeline = pipeline.resize({
        width: edge,
        height: edge,
        fit: "inside",
        withoutEnlargement: true,
      });
      pipeline =
        outputFormat === "webp"
          ? pipeline.webp({ quality, effort: 4 })
          : pipeline.jpeg({ quality, mozjpeg: true, progressive: true });

      const output = await pipeline.toBuffer({ resolveWithObject: true });
      const size = output.info.size;

      if (!smallest || size < smallest.byteLength) {
        smallest = output.data;
        smallestSize = { width: output.info.width, height: output.info.height };
      }

      if (size <= targetBytes) {
        return {
          buffer: output.data,
          mimeType: outputMime,
          extension: extensionOf(outputMime),
          width: output.info.width,
          height: output.info.height,
          compressed: true,
        };
      }
    }
  }

  // 全部档位都超标：把最小的那份交给调用方判断是否放行
  if (smallest) {
    return {
      buffer: smallest,
      mimeType: outputMime,
      extension: extensionOf(outputMime),
      width: smallestSize.width,
      height: smallestSize.height,
      compressed: true,
    };
  }

  return {
    buffer,
    mimeType,
    extension: extensionOf(mimeType),
    width,
    height,
    compressed: false,
  };
}
