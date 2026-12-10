import "server-only";
import type { AssetKind, OrderStatus, PageStatus } from "@/server/db/generated/enums";
import { assetContentUrl } from "@/lib/assets";
import type {
  AssetDto,
  CustomerDto,
  OrderListItem,
  PageListItem,
  PageStatusKey,
  OrderStatusKey,
} from "@/types/api";

/**
 * 数据库行 → 对外 DTO 的唯一映射入口。
 * 好处：字段白名单集中在一处，新增字段时不会意外把内部字段暴露给前端。
 */

type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  wechat: string | null;
  note: string | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function mapCustomer(row: CustomerRow): CustomerDto {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    wechat: row.wechat,
    note: row.note,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

import { summarizeMaterials } from "@/lib/material-summary";

type OrderListRow = {
  id: string;
  orderNo: string;
  status: OrderStatus;
  amountCents: number;
  packageDays: number | null;
  title: string | null;
  createdAt: Date;
  customer: { id: string; name: string };
  page: { id: string; slug: string; status: PageStatus; config: unknown } | null;
};

export function mapOrderListItem(row: OrderListRow): OrderListItem {
  return {
    id: row.id,
    orderNo: row.orderNo,
    status: row.status as OrderStatusKey,
    amountCents: row.amountCents,
    packageDays: row.packageDays,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    customer: { id: row.customer.id, name: row.customer.name },
    page: row.page
      ? { id: row.page.id, slug: row.page.slug, status: row.page.status as PageStatusKey }
      : null,
    material: row.page ? summarizeMaterials(row.page.config) : null,
  };
}

type AssetRow = {
  id: string;
  kind: AssetKind;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string | null;
  sortOrder: number;
  createdAt: Date;
};

export function mapAsset(row: AssetRow): AssetDto {
  return {
    id: row.id,
    kind: row.kind,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    altText: row.altText,
    sortOrder: row.sortOrder,
    contentUrl: assetContentUrl(row.id),
    createdAt: row.createdAt.toISOString(),
  };
}

type PageListRow = {
  id: string;
  slug: string;
  title: string;
  status: PageStatus;
  expireAt: Date;
  updatedAt: Date;
  customer: { id: string; name: string };
  order: { id: string; orderNo: string };
  template: { code: string; name: string };
};

export function mapPageListItem(row: PageListRow): PageListItem {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status as PageStatusKey,
    expireAt: row.expireAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    customer: { id: row.customer.id, name: row.customer.name },
    order: { id: row.order.id, orderNo: row.order.orderNo },
    template: { code: row.template.code, name: row.template.name },
  };
}
