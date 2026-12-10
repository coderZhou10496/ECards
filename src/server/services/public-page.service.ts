import "server-only";
import { assetContentUrl } from "@/lib/assets";
import { decidePageAccess } from "@/lib/page-access";
import {
  loveConfigSchema,
  referencedAssetIds,
  type LoveConfig,
} from "@/lib/validators/page-config.schema";
import { prisma } from "@/server/db";
import { Errors } from "@/server/utils/errors";
import { SLUG_LENGTH } from "@/server/utils/slug";
import type { PageStatusKey } from "@/types/api";

/**
 * 客户展示端数据装配。
 * 职责：一次查询取齐页面 / 模板 / 素材，按访问规则判定，只把展示所需字段交给页面。
 * 安全：素材只下发「被当前页面配置引用且未删除」的那几个，URL 由服务端生成，前端拿不到内部 ID 列表。
 */

export const LOVE_TEMPLATE = "love-v1";

const SLUG_PATTERN = new RegExp(`^[0-9A-Za-z]{${SLUG_LENGTH}}$`);

export type LovePageData = {
  slug: string;
  title: string;
  status: PageStatusKey;
  expireAtIso: string;
  config: LoveConfig;
  /** 素材 ID → 可访问 URL；仅包含当前页面真正引用到的素材 */
  assetUrls: Record<string, string>;
  preview: boolean;
};

export type LovePageResult =
  | { kind: "ok"; page: LovePageData }
  | { kind: "notYet"; effectiveFromIso: string }
  | { kind: "expired"; expireAtIso: string }
  | { kind: "unavailable" };

const pageSelect = {
  id: true,
  slug: true,
  title: true,
  status: true,
  effectiveFrom: true,
  expireAt: true,
  deletedAt: true,
  config: true,
  template: { select: { code: true, status: true } },
  assets: { select: { id: true, kind: true, deletedAt: true } },
} as const;

type PageRow = {
  id: string;
  slug: string;
  title: string;
  status: PageStatusKey;
  effectiveFrom: Date | null;
  expireAt: Date;
  deletedAt: Date | null;
  config: unknown;
  template: { code: string; status: "ACTIVE" | "INACTIVE" };
  assets: { id: string; kind: "IMAGE" | "AUDIO"; deletedAt: Date | null }[];
};

async function findPage(slug: string): Promise<PageRow | null> {
  // 形态不合法直接返回，避免无意义的数据库探测
  if (!SLUG_PATTERN.test(slug)) return null;

  return prisma.customPage.findUnique({
    where: { slug },
    select: pageSelect,
  }) as Promise<PageRow | null>;
}

function buildAssetUrls(
  slug: string,
  config: LoveConfig,
  row: PageRow,
  preview: boolean,
): Record<string, string> {
  const usable = new Set(
    row.assets.filter((asset) => asset.deletedAt === null).map((asset) => asset.id),
  );

  const urls: Record<string, string> = {};
  for (const assetId of referencedAssetIds(config)) {
    if (!usable.has(assetId)) continue;
    urls[assetId] = preview
      ? assetContentUrl(assetId)
      : `/api/public/love/${slug}/assets/${assetId}`;
  }
  return urls;
}

/**
 * 读取客户可访问的页面。
 * @param slug 22 位公开标识
 * @param options.preview 管理员预览：跳过状态与到期校验（鉴权由调用方负责）
 */
export async function loadLovePage(
  slug: string,
  options: { preview?: boolean } = {},
): Promise<LovePageResult> {
  const preview = options.preview === true;
  const row = await findPage(slug);

  if (!row || row.deletedAt) return { kind: "unavailable" };

  const access = decidePageAccess({
    status: row.status,
    expireAt: row.expireAt,
    now: new Date(),
    preview,
  });
  if (access === "unavailable") return { kind: "unavailable" };
  if (access === "expired") return { kind: "expired", expireAtIso: row.expireAt.toISOString() };

  // 已发布但还没到生效日：不泄露任何内容，只告知开启日期（预览除外）
  if (!preview && row.effectiveFrom && row.effectiveFrom.getTime() > Date.now()) {
    return { kind: "notYet", effectiveFromIso: row.effectiveFrom.toISOString() };
  }

  // MVP 只实现了 love-v1，其他主题或配置结构损坏一律按不可用处理，避免把半成品放给客户
  if (row.template.code !== LOVE_TEMPLATE) return { kind: "unavailable" };

  const parsed = loveConfigSchema.safeParse(row.config);
  if (!parsed.success) return { kind: "unavailable" };

  return {
    kind: "ok",
    page: {
      slug: row.slug,
      title: row.title,
      status: row.status,
      expireAtIso: row.expireAt.toISOString(),
      config: parsed.data,
      assetUrls: buildAssetUrls(row.slug, parsed.data, row, preview),
      preview,
    },
  };
}

/**
 * 公开素材读取：只有「页面当前可访问」且「素材被该页面配置引用」才放行。
 * 到期或未发布时一律 404，避免通过素材 URL 绕过页面拦截。
 */
export async function loadPublicAsset(
  slug: string,
  assetId: string,
): Promise<{ id: string; mimeType: string }> {
  const row = await findPage(slug);
  if (!row || row.deletedAt) throw Errors.notFound("文件不存在");

  const access = decidePageAccess({ status: row.status, expireAt: row.expireAt, now: new Date() });
  if (access !== "ok") throw Errors.notFound("文件不存在");
  if (row.template.code !== LOVE_TEMPLATE) throw Errors.notFound("文件不存在");

  const parsed = loveConfigSchema.safeParse(row.config);
  if (!parsed.success) throw Errors.notFound("文件不存在");

  const referenced = referencedAssetIds(parsed.data).includes(assetId);
  const asset = row.assets.find((item) => item.id === assetId && item.deletedAt === null);
  if (!referenced || !asset) throw Errors.notFound("文件不存在");

  const detail = await prisma.asset.findUnique({
    where: { id: asset.id },
    select: { id: true, mimeType: true },
  });
  if (!detail) throw Errors.notFound("文件不存在");

  return detail;
}
