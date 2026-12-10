import QRCode from "qrcode";
import { customerPageUrl } from "@/server/utils/urls";
import { requireAdmin } from "@/server/auth/guard";
import { getPageDetail } from "@/server/services/page.service";
import { loadOrNotFound } from "@/server/utils/page-errors";
import { fail } from "@/server/utils/api-response";

type Context = { params: Promise<{ id: string }> };

/**
 * GET /api/admin/pages/:id/qrcode?size=1024 —— 下载客户页二维码 PNG。
 * 后台接口，需登录；二维码内容固定读 LOVE_URL，不接受客户端传入 URL（防 Host 注入）。
 * 返回二进制，所以不走 withApi（它约定 JSON 响应），这里手动做错误兜底。
 */
export async function GET(request: Request, context: Context) {
  try {
    await requireAdmin();

    const { id } = await context.params;
    const page = await loadOrNotFound(() => getPageDetail(id));

    const rawSize = Number(new URL(request.url).searchParams.get("size") ?? 1024);
    const size = Number.isFinite(rawSize)
      ? Math.min(Math.max(Math.round(rawSize), 256), 2048)
      : 1024;

    const png = await QRCode.toBuffer(customerPageUrl(page.slug), {
      type: "png",
      width: size,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#241c1cff", light: "#ffffffff" },
    });

    return new Response(new Uint8Array(png), {
      status: 200,
      headers: {
        "content-type": "image/png",
        "content-disposition": `attachment; filename="shiyu-${page.slug}.png"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
