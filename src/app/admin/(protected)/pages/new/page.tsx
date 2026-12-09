import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { listPageableOrders } from "@/server/services/order.service";
import { PageCreateForm } from "@/features/pages/page-create-form";
import { cardClass } from "@/components/ui/styles";
import { firstParam, type RawSearchParams } from "@/lib/search-params";

export const metadata = { title: "创建网页", robots: { index: false, follow: false } };

export default async function NewPagePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageAdmin();

  const raw = await searchParams;
  const defaultOrderId = firstParam(raw, "orderId");
  const orders = await listPageableOrders();

  return (
    <div className="space-y-5">
      <header>
        <Link
          href="/admin/pages"
          className="text-muted hover:text-rose-deep inline-flex items-center gap-1 text-xs"
        >
          <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
          返回网页列表
        </Link>
        <h1 className="text-ink mt-2 font-serif text-xl">创建专属网页</h1>
        <p className="text-muted mt-1 text-xs">
          网页初始为草稿，配置完成后再进入发布流程（阶段 6）
        </p>
      </header>

      <div className={`${cardClass} p-5`}>
        <PageCreateForm orders={orders} defaultOrderId={defaultOrderId} />
      </div>
    </div>
  );
}
