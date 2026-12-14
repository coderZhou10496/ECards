/* eslint-disable no-console -- 本地 CLI 脚本，需要把检查结果打印给使用者 */
import { randomBytes } from "node:crypto";
import { config as loadEnv } from "dotenv";

/**
 * OSS 连通性与权限自检：put → head → get → delete 一次完整往返。
 * 用法：npm run storage:check
 * 只读取环境变量、不打印任何密钥内容，失败时给出阿里云侧需要检查的位置。
 */

loadEnv({ path: ".env.local" });
loadEnv();

const region = process.env.OSS_REGION ?? "";
const bucket = process.env.OSS_BUCKET ?? "";
const accessKeyId = process.env.OSS_ACCESS_KEY_ID ?? "";
const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET ?? "";
const endpoint = process.env.OSS_ENDPOINT ?? "";
const driver = process.env.STORAGE_DRIVER ?? "local";

const missing = [
  ["OSS_REGION", region],
  ["OSS_BUCKET", bucket],
  ["OSS_ACCESS_KEY_ID", accessKeyId],
  ["OSS_ACCESS_KEY_SECRET", accessKeySecret],
].filter(([, value]) => !value);

if (missing.length > 0) {
  console.error(`[storage:check] 缺少环境变量：${missing.map(([key]) => key).join("、")}`);
  console.error("[storage:check] 请先在 .env.local（或服务器 .env.production）补齐后重试。");
  process.exit(1);
}

console.log(`[storage:check] STORAGE_DRIVER=${driver}  region=${region}  bucket=${bucket}`);
if (driver !== "oss") {
  console.warn("[storage:check] 提示：当前驱动不是 oss，Web 端上传仍会写本地磁盘。");
}

const HINTS: Record<string, string> = {
  InvalidAccessKeyId: "AccessKeyId 不存在或已删除：核对 AK，注意别把子账号的 ID 当成 Bucket 名",
  SignatureDoesNotMatch: "AccessKeySecret 不匹配：重新生成 Secret（只显示一次），并同步到环境变量",
  AccessDenied: "RAM 子账号缺少权限：需要 oss:PutObject / GetObject / DeleteObject / ListObjects",
  NoSuchBucket: "Bucket 名称或 Region 不对：确认 Bucket 所在地域与该 Region 一致",
  InvalidBucketName: "Bucket 名不合法：必须全小写、3–63 位，由字母数字与连字符组成",
  RequestTimeTooSkewed: "服务器时间偏差过大：执行 date 检查时区与 NTP 同步",
};

function hint(error: unknown): string {
  const code = (error as { code?: string }).code ?? "";
  const message = error instanceof Error ? error.message : String(error);
  return `${code || "ERROR"} ${message}${code && HINTS[code] ? `\n   → ${HINTS[code]}` : ""}`;
}

const { default: OSS } = await import("ali-oss");
const client = new OSS({
  region,
  bucket,
  accessKeyId,
  accessKeySecret,
  ...(endpoint ? { endpoint } : {}),
  secure: true,
});

const key = `objects/_healthcheck/${Date.now()}-${randomBytes(4).toString("hex")}.txt`;
const body = Buffer.from(`storage-check ${new Date().toISOString()}`, "utf8");

let failed = false;

async function step<T>(name: string, run: () => Promise<T>): Promise<T | null> {
  const started = Date.now();
  try {
    const result = await run();
    console.log(`[storage:check] ✓ ${name} (${Date.now() - started}ms)`);
    return result;
  } catch (error) {
    failed = true;
    console.error(`[storage:check] ✗ ${name}: ${hint(error)}`);
    return null;
  }
}

await step("put 写入", () =>
  client.put(key, body, { mime: "text/plain", headers: { "x-oss-forbid-overwrite": "true" } }),
);

const exists = await step("head 探测", async () => {
  await client.head(key);
  return true;
});

await step("get 读取", async () => {
  const result = await client.get(key);
  const content = result.content as Buffer;
  if (content.toString("utf8") !== body.toString("utf8")) {
    throw new Error("读回内容与写入内容不一致");
  }
  return content;
});

await step("签名字段生成", async () => {
  const url = client.signatureUrl(key, { expires: 300, method: "GET" });
  if (!url.includes("Signature=") || !url.includes("Expires=")) {
    throw new Error("签名地址缺少 Signature/Expires 参数");
  }
  console.log(`[storage:check]   签名地址前缀 ${url.split("?")[0]}`);
  return url;
});

await step("delete 清理", () => client.delete(key));

if (!exists) {
  console.error("[storage:check] 写入或探测失败，跳过后续读取校验。");
}

if (failed) {
  console.error("[storage:check] 自检未通过，请按上面的提示修正后重跑。");
  process.exit(1);
}

console.log("[storage:check] 全部通过：凭据有效、读写删权限齐备、签名可用。");
