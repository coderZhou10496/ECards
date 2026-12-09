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
