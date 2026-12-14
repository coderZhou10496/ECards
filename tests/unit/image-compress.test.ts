import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { compressImage, IMAGE_COMPRESS_TARGET_BYTES } from "@/server/storage/image-compress";

/** 造一张体积明显超标的照片（随机噪点让 JPEG 压不下去） */
async function makeLargeJpeg(width = 4000, height = 3000): Promise<Buffer> {
  const pixels = Buffer.alloc(width * height * 3);
  for (let i = 0; i < pixels.length; i += 1) {
    pixels[i] = Math.floor(Math.random() * 256);
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 100 })
    .toBuffer();
}

describe("compressImage", () => {
  it("小图原样返回，不改字节也不改格式", async () => {
    const small = await sharp({
      create: { width: 200, height: 200, channels: 3, background: "#c88" },
    })
      .jpeg()
      .toBuffer();

    const result = await compressImage(small, "image/jpeg");

    expect(result.compressed).toBe(false);
    expect(result.buffer.equals(small)).toBe(true);
    expect(result.mimeType).toBe("image/jpeg");
    expect(result.width).toBe(200);
  });

  it("超过 5MB 的 JPEG 被压到目标体积以内", async () => {
    const large = await makeLargeJpeg();
    expect(large.byteLength).toBeGreaterThan(IMAGE_COMPRESS_TARGET_BYTES);

    const result = await compressImage(large, "image/jpeg");

    expect(result.compressed).toBe(true);
    expect(result.buffer.byteLength).toBeLessThanOrEqual(IMAGE_COMPRESS_TARGET_BYTES);
    expect(result.mimeType).toBe("image/jpeg");
    // 长边被限制在 2560 以内
    expect(Math.max(result.width, result.height)).toBeLessThanOrEqual(2560);
  });

  it("超大 PNG 转成 WebP 并压到目标体积以内", async () => {
    const png = await sharp(await makeLargeJpeg(3000, 2000))
      .png()
      .toBuffer();
    expect(png.byteLength).toBeGreaterThan(IMAGE_COMPRESS_TARGET_BYTES);

    const result = await compressImage(png, "image/png");

    expect(result.compressed).toBe(true);
    expect(result.mimeType).toBe("image/webp");
    expect(result.extension).toBe("webp");
    expect(result.buffer.byteLength).toBeLessThanOrEqual(IMAGE_COMPRESS_TARGET_BYTES);
  });

  it("小图不放大：原图小于长边上限时保持原尺寸", async () => {
    const moderate = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: "#6a8" },
    })
      .jpeg({ quality: 100 })
      .toBuffer();

    const result = await compressImage(moderate, "image/jpeg", 1);
    // 目标体积被设成 1 字节，必然进入压缩分支，但尺寸不应被放大
    expect(result.width).toBeLessThanOrEqual(1200);
    expect(result.height).toBeLessThanOrEqual(800);
  });
});
