import QRCode from "qrcode";
import { customerPageUrl } from "@/server/utils/urls";
import { CopyLinkButton } from "./copy-link-button";
import { cardClass } from "@/components/ui/styles";
import type { PageStatusKey } from "@/types/api";

/**
 * 客户链接与二维码（服务端渲染）。
 * 链接来源是环境变量 LOVE_URL（customerPageUrl），不是请求 Host：
 * 后台可能在 admin 域打开，二维码里必须是客户能访问的 love 域地址。
 * 二维码在服务端生成 PNG data URL，前端不需要额外的二维码运行时。
 */
export async function PageShare({
  pageId,
  slug,
  status,
}: {
  pageId: string;
  slug: string;
  status: PageStatusKey;
}) {
  const url = customerPageUrl(slug);
  const qrDataUrl = await QRCode.toDataURL(url, {
    width: 320,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#241c1cff", light: "#ffffffff" },
  });

  const published = status === "PUBLISHED";

  return (
    <section className={`${cardClass} px-5 py-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-ink font-serif text-base">客户链接与二维码</h2>
        <span
          className={
            published
              ? "rounded-full bg-[#e9f5ec] px-2.5 py-1 text-[11px] text-[#2f6b3c]"
              : "rounded-full bg-[#f2f0ee] px-2.5 py-1 text-[11px] text-[#6b625f]"
          }
        >
          {published ? "已发布，可直接分享" : "未发布，扫码会看到失效提示"}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="border-line shrink-0 rounded-xl border bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- 服务端生成的 data URL，无需图片优化 */}
          <img
            src={qrDataUrl}
            alt="客户访问二维码"
            width={160}
            height={160}
            className="h-40 w-40"
          />
        </div>

        <div className="min-w-0 space-y-3">
          <div>
            <p className="text-muted text-[11px]">客户访问地址</p>
            <p className="text-ink mt-1 font-mono text-xs break-all">{url}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyLinkButton url={url} />
            <a
              href={`/api/admin/pages/${pageId}/qrcode?size=1024`}
              className="border-line text-ink-soft hover:text-ink inline-flex items-center rounded-full border px-3 py-1.5 text-xs"
            >
              下载高清 PNG
            </a>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="border-line text-ink-soft hover:text-ink inline-flex items-center rounded-full border px-3 py-1.5 text-xs"
            >
              在浏览器打开
            </a>
          </div>

          <p className="text-muted text-[11px] leading-6">
            续费或延长有效期不会改变链接与二维码；换模板版本同样沿用该地址。 二维码由服务端按
            LOVE_URL 生成，不使用后台当前访问域名。
          </p>
        </div>
      </div>
    </section>
  );
}
