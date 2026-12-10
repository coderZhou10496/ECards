import { z } from "zod";
import { assetQuerySchema } from "@/lib/validators/page.schema";
import { assertCsrf } from "@/server/auth/csrf";
import { requirePermission } from "@/server/auth/guard";
import { listAssets, uploadAsset } from "@/server/services/asset.service";
import { created, ok, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";
import { readSearch } from "@/server/utils/validate";

const uploadFieldsSchema = z.object({
  kind: z.enum(["IMAGE", "AUDIO"]),
  pageId: z.string().trim().min(1).optional(),
  customerId: z.string().trim().min(1).optional(),
  altText: z.string().trim().max(200).optional(),
});

/** GET /api/admin/assets?pageId=... —— 按网页或客户列出素材元数据 */
export const GET = withApi(async (request) => {
  await requirePermission("read");

  const query = await readSearch(request, assetQuerySchema);
  return ok({ assets: await listAssets(query) });
});

/** POST /api/admin/assets —— 上传素材（multipart/form-data，服务端嗅探真实类型） */
export const POST = withApi(async (request) => {
  const context = await requirePermission("asset:write");
  await assertCsrf(request);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    throw Errors.validation(undefined, "请使用 multipart/form-data 上传文件");
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw Errors.validation([{ path: "file", message: "请选择要上传的文件" }]);
  }

  const parsed = uploadFieldsSchema.safeParse({
    kind: form.get("kind") ?? undefined,
    pageId: form.get("pageId") ?? undefined,
    customerId: form.get("customerId") ?? undefined,
    altText: form.get("altText") ?? undefined,
  });
  if (!parsed.success) {
    throw Errors.validation(
      parsed.error.issues.map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    );
  }

  const asset = await uploadAsset(context, file, parsed.data, requestMeta(request));
  return created({ asset }, "素材已上传");
});
