import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { listCustomerOptions } from "@/server/services/customer.service";
import { OrderForm } from "@/features/orders/order-form";
import { EmptyState } from "@/components/ui/empty-state";
import { cardClass, primaryButtonClass } from "@/components/ui/styles";
import { firstParam, type RawSearchParams } from "@/lib/search-params";

export const metadata = { title: "新建订单", robots: { index: false, follow: false } };

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageAdmin();

  const raw = await searchParams;
  const defaultCustomerId = firstParam(raw, "customerId");
  const customers = await listCustomerOptions();

  return (
    <div className="space-y-5">
      <header>
        <Link
          href="/admin/orders"
          className="text-muted hover:text-rose-deep inline-flex items-center gap-1 text-xs"
        >
          <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
          返回订单列表
        </Link>
        <h1 className="text-ink mt-2 font-serif text-xl">新建订单</h1>
        <p className="text-muted mt-1 text-xs">金额由后台手工录入，按整数分存储</p>
      </header>

      <div className={`${cardClass} p-5`}>
        {customers.length === 0 ? (
          <EmptyState
            title="还没有客户"
            description="订单必须关联客户。请先创建客户档案，再回来下单。"
            action={
              <Link href="/admin/customers/new" className={primaryButtonClass}>
                新建客户
              </Link>
            }
          />
        ) : (
          <OrderForm customers={customers} defaultCustomerId={defaultCustomerId} />
        )}
      </div>
    </div>
  );
}
