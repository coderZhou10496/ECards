import type { Metadata } from "next";
import { StatusScreen } from "@/features/love/status-screen";

export const metadata: Metadata = {
  title: "页面暂不可用 · 时屿",
  robots: { index: false, follow: false },
};

export default function UnavailablePage() {
  return (
    <StatusScreen
      kind="unavailable"
      title="这封回忆暂时打不开"
      description="链接可能已失效，或这封回忆还没有公开。"
      hint="请核对链接是否完整；仍有问题可以联系为你制作网页的人。"
    />
  );
}
