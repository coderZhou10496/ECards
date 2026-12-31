import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { loadMaterialPreview } from "@/server/services/material-preview.service";
import { MATERIAL_PREVIEW_COOKIE_NAME } from "@/lib/material-preview";
import { todayInTimeZone } from "@/lib/love-days";
import { AnniversaryExperience } from "@/features/anniversary/anniversary-experience";
import type { AnniversaryConfig } from "@/features/anniversary/anniversary-config";
import { CinematicAnniversaryExperience } from "@/features/cinematic-anniversary/cinematic-experience";
import type { CinematicAnniversaryConfig } from "@/features/cinematic-anniversary/cinematic-config";
import { ConfessionExperience } from "@/features/confession/confession-experience";
import type { ConfessionPageConfig } from "@/features/confession/confession-config";
import { LetterConfessionExperience } from "@/features/letter-confession/letter-experience";
import type { LetterConfessionConfig } from "@/features/letter-confession/letter-config";
import { MaterialPreviewBanner } from "@/features/material/material-preview-banner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "我的网页预览 · 时屿",
  robots: { index: false, follow: false },
};

function PreviewUnavailable({ reason }: { reason: "no_access" | "not_submitted" | "invalid" }) {
  const message =
    reason === "not_submitted"
      ? "请先提交资料，再打开预览。"
      : reason === "no_access"
        ? "预览入口已失效。请在当前手机的资料收集页重新提交资料后，再点击底部预览入口。"
        : "当前资料暂时无法生成预览，请联系商家确认模板和资料。";
  return (
    <main className="bg-paper text-ink flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="border-line w-full max-w-md rounded-3xl border bg-white p-6 text-center shadow-sm">
        <p className="text-lg font-semibold">暂时无法预览</p>
        <p className="text-muted mt-3 text-sm leading-7">{message}</p>
        <Link
          href="/"
          className="text-rose-deep mt-6 inline-flex text-sm underline underline-offset-4"
        >
          返回时屿首页
        </Link>
      </div>
    </main>
  );
}

export default async function MaterialPreviewPage() {
  const store = await cookies();
  const token = store.get(MATERIAL_PREVIEW_COOKIE_NAME)?.value;
  const result = await loadMaterialPreview(token);

  if (result.kind !== "ok") return <PreviewUnavailable reason={result.reason} />;

  const config = result.config;
  if (result.templateCode === "love-v4") {
    return (
      <>
        <MaterialPreviewBanner />
        <AnniversaryExperience
          config={config as unknown as AnniversaryConfig}
          initialToday={todayInTimeZone()}
        />
      </>
    );
  }
  if (result.templateCode === "love-v5") {
    return (
      <>
        <MaterialPreviewBanner />
        <CinematicAnniversaryExperience
          config={config as unknown as CinematicAnniversaryConfig}
          initialToday={todayInTimeZone()}
        />
      </>
    );
  }
  if (result.templateCode === "confession-v1") {
    return (
      <>
        <MaterialPreviewBanner />
        <ConfessionExperience
          config={config as unknown as ConfessionPageConfig}
          showcaseBadge="预览模式 · 网页尚未正式发布"
        />
      </>
    );
  }
  return (
    <div className="relative bg-[#f6f0e5]">
      <MaterialPreviewBanner />
      <LetterConfessionExperience
        config={config as unknown as LetterConfessionConfig}
        showcaseBadge="预览模式 · 网页尚未正式发布"
      />
    </div>
  );
}
