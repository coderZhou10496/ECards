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
  "PENDING" | "PRODUCING" | "TO_DELIVER" | "COMPLETED" | "CANCELLED";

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

import type {
  AdminMaterialState,
  MaterialFormKey,
  MaterialSubmissionData,
  PublicMaterialState,
} from "@/lib/material-collection";
import type { MaterialSummary } from "@/lib/material-summary";
import type { AnniversaryTarget } from "@/lib/anniversary-target";

/** 订单选定的网页模板摘要（历史未选模板的订单为 null） */
export type OrderTemplateDto = {
  code: string;
  name: string;
  shortName: string;
  themeLabel: string;
  formKey: MaterialFormKey;
  supportsPageCreation: boolean;
};

export type OrderListItem = {
  id: string;
  orderNo: string;
  status: OrderStatusKey;
  amountCents: number;
  title: string | null;
  createdAt: string;
  /** 订单选择的网页模板；历史订单可能为空 */
  template: OrderTemplateDto | null;
  /** 恋爱纪念日模板展示目标；非恋爱纪念日订单为 null，未选择时默认一周年 */
  anniversaryTarget: AnniversaryTarget | null;
  customer: { id: string; name: string };
  page: { id: string; slug: string; status: PageStatusKey } | null;
  /** 素材齐全度：未建网页时为 null（派生标记，不是订单状态） */
  material: MaterialSummary | null;
  /** 客户资料收集状态：未生成收集链接时为 null（派生标记，不是订单状态） */
  materialCollectionState: AdminMaterialState | null;
};

/** 后台看到的订单资料收集详情（含客户提交的文字与照片） */
export type MaterialCollectionDto = {
  id: string;
  /** 客户填写链接（基于 LOVE_URL 生成） */
  url: string;
  /** 生成链接时固化的资料表单类型 */
  formKey: MaterialFormKey;
  state: AdminMaterialState;
  tokenExpiresAt: string;
  /** 链接本身是否已过期（即使客户已提交、后台状态仍显示已提交，也单独标明链接是否还能打开） */
  linkExpired: boolean;
  revokedAt: string | null;
  submittedAt: string | null;
  confirmedAt: string | null;
  revision: number;
  data: MaterialSubmissionData | null;
  photos: AssetDto[];
  createdAt: string;
  updatedAt: string;
};

export type PublicMaterialPhoto = {
  id: string;
  /** 公开预览地址：/api/public/material/[token]/assets/[assetId] */
  url: string;
  width: number | null;
  height: number | null;
};

/** 客户资料填写页的初始数据 */
export type PublicMaterialCopyFieldKey =
  | "story"
  | "heartbeatMoments"
  | `heartbeatMomentsItem${number}`
  | "feelings"
  | "preparation"
  | `preparationStory${number}`
  | "message"
  | "letter"
  | "ending"
  | `timelineTitle${number}`
  | `timelineDescription${number}`;

export type PublicMaterialCollection = {
  state: PublicMaterialState;
  /** 订单当前状态；用于在已取消/已完成时展示对应提示 */
  orderStatus: OrderStatusKey | null;
  /** 当前链接对应主题的资料表单（LOVE 恋爱纪念日 / PROPOSAL 恋爱表白） */
  formKey: MaterialFormKey;
  /** 各文案输入框对应的网页模板默认文案，供「点我使用默认文案」填充（不含照片配文） */
  defaultCopy?: Partial<Record<PublicMaterialCopyFieldKey, string>> | null;
  tokenExpiresAt: string;
  submittedAt: string | null;
  revision: number;
  orderTitle: string | null;
  customerName: string | null;
  data: MaterialSubmissionData | null;
  photos: PublicMaterialPhoto[];
  maxPhotos: number;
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
  /** 客户资料收集（未生成链接时为 null） */
  materialCollection: MaterialCollectionDto | null;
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
  /** 模板示例页路径（如 /templates/love-v1），用于发给客户挑选风格 */
  previewKey: string | null;
  status: "ACTIVE" | "INACTIVE";
  latestVersion: number;
  versions: TemplateVersionDto[];
  pageCount: number;
};

export type AssetDto = {
  id: string;
  kind: "IMAGE" | "AUDIO";
  /** OSS 对象路径（如 pages/<订单号>/<网页ID>/xxx.webp），便于在阿里云控制台定位文件 */
  objectKey: string;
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
