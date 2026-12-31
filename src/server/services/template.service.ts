import "server-only";
import type { AuthContext } from "@/server/auth/guard";
import { prisma } from "@/server/db";
import type { TemplateStatus } from "@/server/db/generated/enums";
import { assertPermission } from "@/server/policies/roles";
import { AUDIT_ACTIONS, writeAudit } from "@/server/services/audit.service";
import { Errors } from "@/server/utils/errors";
import type { RequestMeta } from "@/server/utils/request";
import type { TemplateDto } from "@/types/api";
import { RETIRED_LOVE_TEMPLATE_CODES } from "@/lib/love-templates";

const templateSelect = {
  id: true,
  code: true,
  name: true,
  theme: true,
  description: true,
  previewKey: true,
  status: true,
  latestVersion: true,
  versions: {
    select: { id: true, version: true, changelog: true, publishedAt: true },
    orderBy: { version: "desc" as const },
  },
  _count: { select: { pages: true } },
};

type TemplateRow = {
  id: string;
  code: string;
  name: string;
  theme: string;
  description: string | null;
  previewKey: string | null;
  status: TemplateStatus;
  latestVersion: number;
  versions: { id: string; version: number; changelog: string | null; publishedAt: Date }[];
  _count: { pages: number };
};

function mapTemplate(row: TemplateRow): TemplateDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    theme: row.theme,
    description: row.description,
    previewKey: row.previewKey,
    status: row.status,
    latestVersion: row.latestVersion,
    versions: row.versions.map((version) => ({
      id: version.id,
      version: version.version,
      changelog: version.changelog,
      publishedAt: version.publishedAt.toISOString(),
    })),
    pageCount: row._count.pages,
  };
}

export async function listTemplates(): Promise<TemplateDto[]> {
  const rows = await prisma.template.findMany({
    select: templateSelect,
    orderBy: [{ theme: "asc" }, { createdAt: "asc" }],
  });
  // 已下线的旧版恋爱纪念日模板不再出现在模板管理与可选列表中；历史网页绑定关系仍保留在数据库
  return rows
    .filter((row) => !RETIRED_LOVE_TEMPLATE_CODES.includes(row.code))
    .map(mapTemplate);
}

export async function getTemplateByCode(code: string): Promise<TemplateDto | null> {
  const row = await prisma.template.findUnique({ where: { code }, select: templateSelect });
  return row ? mapTemplate(row) : null;
}

/** 启用/停用模板：仅负责人可操作，已交付页面不受影响（页面绑定具体版本） */
export async function setTemplateStatus(
  context: AuthContext,
  id: string,
  status: TemplateStatus,
  meta: RequestMeta,
): Promise<TemplateDto> {
  assertPermission(context.admin.role, "template:write");

  const existing = await prisma.template.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) throw Errors.notFound("模板不存在");
  if (existing.status === status) throw Errors.validation(undefined, "模板已是该状态");

  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.template.update({
      where: { id },
      data: { status },
      select: templateSelect,
    });

    await writeAudit(
      {
        actorId: context.admin.id,
        actorName: context.admin.username,
        action: AUDIT_ACTIONS.TEMPLATE_STATUS_CHANGED,
        targetType: "TEMPLATE",
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { from: existing.status, to: status },
      },
      tx,
    );

    return updated;
  });

  return mapTemplate(row);
}
