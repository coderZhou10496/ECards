import { PAGINATION } from "@/lib/constants";

export type Pagination = { page: number; pageSize: number; skip: number; take: number };

export type PageResult<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

function toPositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) return fallback;
  return value;
}

/** 解析统一分页参数，非法值回落到默认，且限制上限防止拖库 */
export function parsePagination(searchParams: URLSearchParams): Pagination {
  const page = toPositiveInt(searchParams.get("page"), PAGINATION.defaultPage);
  const pageSize = Math.min(
    toPositiveInt(searchParams.get("pageSize"), PAGINATION.defaultPageSize),
    PAGINATION.maxPageSize,
  );

  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export function buildPageResult<T>(
  items: T[],
  total: number,
  pagination: Pick<Pagination, "page" | "pageSize">,
): PageResult<T> {
  return {
    items,
    page: pagination.page,
    pageSize: pagination.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pagination.pageSize)),
  };
}
