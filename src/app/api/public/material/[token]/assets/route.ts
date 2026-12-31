import { assertRateLimit } from "@/server/auth/rate-limit";
import { uploadPublicMaterialPhoto } from "@/server/services/material-collection.service";
import { created, withApi } from "@/server/utils/api-response";
import { Errors } from "@/server/utils/errors";
import { requestMeta } from "@/server/utils/request";

type Context = { params: Promise<{ token: string }> };

/** POST /api/public/material/:token/assets —— 客户上传资料照片（multipart，字段名 file） */
export const POST = withApi<Context>(async (request, context) => {
  const { token } = await context.params;
  const meta = requestMeta(request);
  assertRateLimit(`material-upload:${token.slice(0, 64)}:${meta.ip}`, 80, 10 * 60 * 1000);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    throw Errors.validation(undefined, "请使用 multipart/form-data 上传照片");
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw Errors.validation([{ path: "file", message: "请选择要上传的照片" }]);
  }

  const asset = await uploadPublicMaterialPhoto(token, file);
  return created({ asset }, "照片已上传");
});
