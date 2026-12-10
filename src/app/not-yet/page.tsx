import { StatusScreen } from "@/features/love/status-screen";

export const metadata = {
  title: "页面尚未开启 · 时屿",
  robots: { index: false, follow: false },
};

/** 已发布但未到生效日：只告知开启日期，不渲染任何客户内容 */
export default async function NotYetPage({
  searchParams,
}: {
  searchParams: Promise<{ d?: string }>;
}) {
  const { d } = await searchParams;
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;

  return (
    <StatusScreen
      kind="pending"
      title="这封回忆还没开启"
      description={date ? `${date} 起正式开启，到时再来看看。` : "还没到开启时间，请稍后再来。"}
      hint="链接长期有效，不用重新索要；到时间刷新即可。"
    />
  );
}
