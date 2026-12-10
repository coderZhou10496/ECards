/** 与服务端 src/server/utils/api-response.ts 保持一致的前端类型 */

export type ApiSuccess<T> = { success: true; data: T; message: string };

export type ApiFailure = {
  success: false;
  error: { code: string; message: string; details?: unknown; requestId: string };
};

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type CurrentAdmin = {
  id: string;
  username: string;
  displayName: string | null;
  role: "OWNER" | "OPERATOR" | "VIEWER";
  mustChangePassword: boolean;
};

export type DashboardSummary = {
  totalOrders: number;
  totalCustomers: number;
  publishedPages: number;
  expiringIn7Days: number;
  draftPages: number;
};

// ----------------------------- 业务 DTO -----------------------------
// 时间统一以 ISO 字符串跨边界传输，页面按 APP_TIMEZONE 展示。

export type OrderStatusKey =
  "PENDING" | "PRODUCING" | "REVIEWING" | "TO_DELIVER" | "COMPLETED" | "CANCELLED" | "AFTER_SALES";

export type PageStatusKey = "DRAFT" | "PUBLISHED" | "EXPIRED" | "ARCHIVED";

export type CustomerDto = {
  id: string;
  name: string;
  phone: string | null;
  wechat: string | null;
  note: string | null;
  /** 停用时间；非空表示已停用（列表默认隐藏） */
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerListItem = CustomerDto & {
  orderCount: number;
  lastOrderAt: string | null;
};

import type { MaterialSummary } from "@/lib/material-summary";

export type OrderListItem = {
  id: string;
  orderNo: string;
  status: OrderStatusKey;
  amountCents: number;
  packageDays: number | null;
  title: string | null;
  createdAt: string;
  customer: { id: string; name: string };
  page: { id: string; slug: string; status: PageStatusKey } | null;
  /** 素材齐全度：未建网页时为 null（派生标记，不是订单状态） */
  material: MaterialSummary | null;
};

export type AuditLogItem = {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  actorName: string | null;
  result: "SUCCESS" | "FAILURE";
  metadata: Record<string, unknown> | null;
  createdAt: string;
};

export type OrderDetail = OrderListItem & {
  note: string | null;
  currency: string;
  confirmedAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  updatedAt: string;
  customer: CustomerDto;
  history: AuditLogItem[];
  /** 服务端计算的可选下一状态，前端只做展示，真正校验仍在服务端 */
  nextStatuses: OrderStatusKey[];
};

export type CustomerDetail = CustomerDto & {
  orderCount: number;
  orders: OrderListItem[];
};

export type TemplateVersionDto = {
  id: string;
  version: number;
  changelog: string | null;
  publishedAt: string;
};

export type TemplateDto = {
  id: string;
  code: string;
  name: string;
  theme: string;
  description: string | null;
  status: "ACTIVE" | "INACTIVE";
  latestVersion: number;
  versions: TemplateVersionDto[];
  pageCount: number;
};

export type AssetDto = {
  id: string;
  kind: "IMAGE" | "AUDIO";
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string | null;
  sortOrder: number;
  /** 受控访问地址（需要登录），不是公开 CDN 链接 */
  contentUrl: string;
  createdAt: string;
};

export type PageListItem = {
  id: string;
  slug: string;
  title: string;
  status: PageStatusKey;
  expireAt: string;
  updatedAt: string;
  customer: { id: string; name: string };
  order: { id: string; orderNo: string };
  template: { code: string; name: string };
};

export type PageDetail = PageListItem & {
  config: unknown;
  configVersion: number;
  effectiveFrom: string | null;
  publishedAt: string | null;
  createdAt: string;
  customer: CustomerDto;
  assets: AssetDto[];
};
