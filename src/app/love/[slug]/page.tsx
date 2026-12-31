import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/server/auth/guard";
import { loadLovePage } from "@/server/services/public-page.service";
import { daysTogether, todayInTimeZone } from "@/lib/love-days";
import { formatDateOnly } from "@/server/utils/datetime";
import { LoveExperience } from "@/features/love/love-experience";
import { LoveMagazineTemplate } from "@/features/love/love-magazine-template";
import { LoveFilmTemplate } from "@/features/love/love-film-template";
import { PreviewBanner } from "@/features/love/preview-banner";
import type { LovePhoto } from "@/features/love/photo-gallery";
import { AnniversaryExperience } from "@/features/anniversary/anniversary-experience";
import type { AnniversaryConfig } from "@/features/anniversary/anniversary-config";
import { CinematicAnniversaryExperience } from "@/features/cinematic-anniversary/cinematic-experience";
import type { CinematicAnniversaryConfig } from "@/features/cinematic-anniversary/cinematic-config";
import { ConfessionExperience } from "@/features/confession/confession-experience";
import type { ConfessionPageConfig } from "@/features/confession/confession-config";
import { LetterConfessionExperience } from "@/features/letter-confession/letter-experience";
import type { LetterConfessionConfig } from "@/features/letter-confession/letter-config";

/**
 * 恋爱纪念日展示页（/love/[slug]）。
 * 访问判定全部在服务端完成：草稿/归档 → 跳 /unavailable；已到期 → 跳 /expired；
 * 未通过判定前不下发任何配置与素材（状态页是独立路由，不含任何客户内容）。
 * force-dynamic：有效期依赖服务端时间，不能被静态缓存。
 */
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
};

export const metadata: Metadata = {
  title: "时屿 · 专属回忆",
  robots: { index: false, follow: false },
};

export default async function LovePage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const query = await searchParams;

  // 预览只对已登录管理员生效；未登录时按普通访问规则处理，不额外提示
  const preview = query.preview === "1" ? Boolean(await getAuthContext()) : false;

  const result = await loadLovePage(slug, { preview });

  // 规范 3.6：未发布/归档跳失效页，到期跳到期页（服务端跳转，不带任何客户数据）
  if (result.kind === "unavailable") redirect("/unavailable");
  if (result.kind === "expired") redirect("/expired");
  if (result.kind === "notYet") {
    // 只带开启日期（业务日期，不含任何客户内容）
    redirect(`/not-yet?d=${formatDateOnly(new Date(result.effectiveFromIso))}`);
  }

  const { config, assetUrls, templateCode } = result.page;

  // 新版四套模板：配置由后台/客户资料生成，图片地址已由服务端校验并重写为可访问地址
  if (templateCode === "love-v4") {
    return (
      <>
        {preview ? <PreviewBanner /> : null}
        <AnniversaryExperience
          config={config as unknown as AnniversaryConfig}
          initialToday={todayInTimeZone()}
        />
      </>
    );
  }
  if (templateCode === "love-v5") {
    return (
      <>
        {preview ? <PreviewBanner /> : null}
        <CinematicAnniversaryExperience
          config={config as unknown as CinematicAnniversaryConfig}
          initialToday={todayInTimeZone()}
        />
      </>
    );
  }
  if (templateCode === "confession-v1") {
    return (
      <>
        {preview ? <PreviewBanner /> : null}
        <ConfessionExperience
          config={config as unknown as ConfessionPageConfig}
          showcaseBadge={preview ? "管理员预览 · 当前为客户资料生成页面" : undefined}
        />
      </>
    );
  }
  if (templateCode === "confession-v2") {
    return (
      <div className="relative bg-[#f6f0e5]">
        {preview ? <PreviewBanner /> : null}
        <LetterConfessionExperience
          config={config as unknown as LetterConfessionConfig}
          showcaseBadge={preview ? "管理员预览 · 当前为客户资料生成页面" : undefined}
        />
      </div>
    );
  }

  // 旧版 love-v1~v3：只传「配置里引用且服务端确认可用」的素材；顺序与后台配置一致
  const photos: LovePhoto[] = config.photos.flatMap((photo) => {
    const url = assetUrls[photo.assetId];
    return url ? [{ url, caption: photo.caption }] : [];
  });

  const templateProps = {
    config,
    coverUrl: config.coverAssetId ? (assetUrls[config.coverAssetId] ?? null) : null,
    musicUrl: config.musicAssetId ? (assetUrls[config.musicAssetId] ?? null) : null,
    days: daysTogether(config.startDate),
    photos,
    preview,
  };

  return (
    <>
      {preview ? <PreviewBanner /> : null}
      {templateCode === "love-v2" ? (
        <LoveMagazineTemplate {...templateProps} />
      ) : templateCode === "love-v3" ? (
        <LoveFilmTemplate {...templateProps} />
      ) : (
        <LoveExperience {...templateProps} />
      )}
    </>
  );
}
