import { NextResponse } from "next/server";
import { findBgmTrack } from "@/lib/bgm";
import { serverEnv } from "@/lib/env";
import { storage } from "@/server/storage";

export const dynamic = "force-dynamic";

/**
 * GET /api/public/music/:id —— 模板曲库音频播放地址。
 * 只允许曲库白名单内的曲目；OSS 私有 Bucket 下由服务端生成限时签名地址并 302 跳转，
 * 不暴露真实对象路径，也无需将 Bucket 设为公共读。
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const found = findBgmTrack(id);
  if (!found) {
    return new NextResponse("Not Found", { status: 404 });
  }

  try {
    const driver = await storage();
    if (driver.signedUrl) {
      const url = await driver.signedUrl(
        found.track.objectKey,
        serverEnv().SIGNED_URL_TTL_SECONDS,
      );
      return new NextResponse(null, {
        status: 302,
        headers: {
          location: url,
          // 每次播放/拖动进度都重新生成新的签名地址，避免缓存的旧签名过期
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        },
      });
    }

    const body = await driver.get(found.track.objectKey);
    return new NextResponse(new Uint8Array(body), {
      status: 200,
      headers: {
        "content-type": "audio/mpeg",
        "content-length": String(body.byteLength),
        "cache-control": "public, max-age=3600",
        "accept-ranges": "bytes",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
