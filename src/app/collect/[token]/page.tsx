import type { Metadata } from "next";
import { MaterialCollectForm } from "@/features/material/material-collect-form";
import { StatusScreen } from "@/features/love/status-screen";
import { getPublicMaterialCollection } from "@/server/services/material-collection.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "填写你的专属网页资料 · 时屿",
  description: "把你们的名字、故事和照片告诉我们，为你们整理成专属网页。",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ token: string }>;
};

/**
 * 客户资料收集页：/collect/[token]
 * 免登录，仅凭高熵随机 token 访问；token 只在生成链接时发给客户，页面不展示任何后台入口。
 * 状态分流：无效 → 链接打不开；已停用 → 已停用；已过期 → 已过期；
 * 订单已取消/已完成 → 资料收集关闭提示，不再展示可提交表单；
 * 可填写/已提交/已确认交给客户端组件展示表单或只读确认页。
 */
export default async function MaterialCollectPage({ params }: Props) {
  const { token } = await params;
  const collection = await getPublicMaterialCollection(token);

  if (!collection) {
    return (
      <StatusScreen
        kind="unavailable"
        title="这个资料链接打不开"
        description="链接可能不完整，或已被撤销。"
        hint="请核对链接是否完整；仍有问题可以联系为你制作网页的人重新发送。"
      />
    );
  }

  if (collection.state === "ORDER_CLOSED") {
    const cancelled = collection.orderStatus === "CANCELLED";
    return (
      <StatusScreen
        kind="closed"
        title={cancelled ? "该订单已取消" : "该订单已完成"}
        description={
          cancelled
            ? "订单已取消，资料收集已关闭，无法再提交新的资料。"
            : "订单已完成，资料收集已关闭，无法再提交新的资料。"
        }
        hint="如有疑问，请联系为你制作网页的商家。"
      />
    );
  }

  if (collection.state === "REVOKED") {
    return (
      <StatusScreen
        kind="unavailable"
        title="这个资料链接已停用"
        description="商家已停用当前资料收集链接，你之前提交的资料不会丢失。"
        hint="如需继续补充或修改资料，请联系商家重新生成链接。"
      />
    );
  }

  if (collection.state === "EXPIRED") {
    return (
      <StatusScreen
        kind="expired"
        title="这个资料链接已过期"
        description="为了保证资料安全，当前链接已停止收集。"
        hint="请联系商家重新生成资料收集链接。"
      />
    );
  }

  return <MaterialCollectForm token={token} initial={collection} />;
}