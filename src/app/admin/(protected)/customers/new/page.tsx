import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageAdmin } from "@/server/auth/guard";
import { CustomerForm } from "@/features/customers/customer-form";
import { cardClass } from "@/components/ui/styles";

export const metadata = { title: "新建客户", robots: { index: false, follow: false } };

export default async function NewCustomerPage() {
  await requirePageAdmin();

  return (
    <div className="space-y-5">
      <header>
        <Link
          href="/admin/customers"
          className="text-muted hover:text-rose-deep inline-flex items-center gap-1 text-xs"
        >
          <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
          返回客户列表
        </Link>
        <h1 className="text-ink mt-2 font-serif text-xl">新建客户</h1>
        <p className="text-muted mt-1 text-xs">先建档，再为客户创建订单与专属网页</p>
      </header>

      <div className={`${cardClass} p-5`}>
        <CustomerForm mode="create" />
      </div>
    </div>
  );
}
