import type { Metadata } from "next";
import { StatusScreen } from "@/features/love/status-screen";

export const metadata: Metadata = {
  title: "页面已到期 · 时屿",
  robots: { index: false, follow: false },
};

export default function ExpiredPage() {
  return (
    <StatusScreen
      kind="expired"
      title="这封回忆已到期"
      description="网页的展示期已结束，内容暂时收起。"
      hint="想继续保留这段回忆，可以联系商家续费延长展示期。"
    />
  );
}
