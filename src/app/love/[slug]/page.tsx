import type { Metadata } from "next";
import { getAuthContext } from "@/server/auth/guard";
import { loadLovePage } from "@/server/services/public-page.service";
import { daysTogether } from "@/lib/love-days";
import { LoveExperience } from "@/features/love/love-experience";
import { PreviewBanner } from "@/features/love/preview-banner";
import { StatusScreen } from "@/features/love/status-screen";
import type { LovePhoto } from "@/features/love/photo-gallery";

/**
 * 恋爱纪念日展示页（/love/[slug]）。
 * 访问判定全部在服务端完成：未发布/暂停/归档 → 失效页；已到期 → 到期页；未通过前不下发任何素材。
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

  if (result.kind === "unavailable") {
    return (
      <StatusScreen
        kind="unavailable"
        title="这封回忆暂时打不开"
        description="链接可能已失效，或这封回忆还没有公开。"
        hint="如果是刚收到的链接，请稍后再试；仍有问题可以联系为你制作网页的人。"
      />
    );
  }

  if (result.kind === "expired") {
    return (
      <StatusScreen
        kind="expired"
        title="这封回忆已到期"
        description="网页的展示期已结束，内容暂时收起。"
        hint="想继续保留这段回忆，可以联系商家续费延长展示期。"
      />
    );
  }

  const { config, assetUrls } = result.page;

  // 只传「配置里引用且服务端确认可用」的素材；顺序与后台配置一致
  const photos: LovePhoto[] = config.photos.flatMap((photo) => {
    const url = assetUrls[photo.assetId];
    return url ? [{ url, caption: photo.caption }] : [];
  });

  return (
    <>
      {preview ? <PreviewBanner /> : null}
      <LoveExperience
        config={config}
        coverUrl={config.coverAssetId ? (assetUrls[config.coverAssetId] ?? null) : null}
        musicUrl={config.musicAssetId ? (assetUrls[config.musicAssetId] ?? null) : null}
        days={daysTogether(config.startDate)}
        photos={photos}
        preview={preview}
      />
    </>
  );
}
