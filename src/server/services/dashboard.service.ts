import "server-only";
import { prisma } from "@/server/db";
import { addDays } from "@/server/utils/datetime";
import type { DashboardSummary } from "@/types/api";

/** 后台概览：全部为真实统计，数据为空时返回 0 */
export async function getSummary(): Promise<DashboardSummary> {
  const now = new Date();
  const inSevenDays = addDays(now, 7);

  const [totalOrders, totalCustomers, publishedPages, expiringIn7Days, draftPages] =
    await Promise.all([
      prisma.order.count(),
      prisma.customer.count({ where: { deletedAt: null } }),
      prisma.customPage.count({ where: { status: "PUBLISHED", deletedAt: null } }),
      prisma.customPage.count({
        where: {
          status: "PUBLISHED",
          deletedAt: null,
          expireAt: { gte: now, lte: inSevenDays },
        },
      }),
      prisma.customPage.count({ where: { status: "DRAFT", deletedAt: null } }),
    ]);

  return { totalOrders, totalCustomers, publishedPages, expiringIn7Days, draftPages };
}
