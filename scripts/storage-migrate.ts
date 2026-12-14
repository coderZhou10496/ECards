/* eslint-disable no-console -- 本地 CLI 脚本，需要把迁移结果打印给使用者 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { config as loadEnv } from "dotenv";

/**
 * 把「切换存储驱动前」留在本地磁盘的素材搬到 OSS，并回写 Asset.bucket。
 * 用法：
 *   npm run storage:migrate -- --dry-run   只看会搬哪些，不动数据
 *   npm run storage:migrate                实际搬运
 *
 * 幂等：对象已存在于 OSS 时视为成功（Ali OSS 返回 FileAlreadyExists 也算），
 * 因此中断后重跑安全；搬完再把 STORAGE_DRIVER 改成 oss。
 */

loadEnv({ path: ".env.local" });
loadEnv();

const dryRun = process.argv.includes("--dry-run");

const bucket = process.env.OSS_BUCKET ?? "";
const region = process.env.OSS_REGION ?? "";
const accessKeyId = process.env.OSS_ACCESS_KEY_ID ?? "";
const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET ?? "";
const endpoint = process.env.OSS_ENDPOINT ?? "";
const localDir = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? "./.storage");

if (!bucket || !region || !accessKeyId || !accessKeySecret) {
  console.error(
    "[storage:migrate] 需要先配置 OSS_REGION / OSS_BUCKET / OSS_ACCESS_KEY_ID / OSS_ACCESS_KEY_SECRET",
  );
  process.exit(1);
}

const { default: OSS } = await import("ali-oss");
const { prisma } = await import("@/server/db/client");

const client = new OSS({
  region,
  bucket,
  accessKeyId,
  accessKeySecret,
  ...(endpoint ? { endpoint } : {}),
  secure: true,
});

const assets = await prisma.asset.findMany({
  where: { deletedAt: null, bucket: { not: bucket } },
  select: { id: true, objectKey: true, bucket: true, mimeType: true, sizeBytes: true, kind: true },
  orderBy: { createdAt: "asc" },
});

if (assets.length === 0) {
  console.log(`[storage:migrate] 没有需要迁移的素材（目标 bucket=${bucket}）`);
  process.exit(0);
}

const localAssets = assets.filter((asset) => asset.bucket === "local");
const otherAssets = assets.filter((asset) => asset.bucket !== "local");

console.log(
  `[storage:migrate] 待迁移 ${localAssets.length} 个本地素材${dryRun ? "（dry-run，不写入）" : ""}`,
);
if (otherAssets.length > 0) {
  console.warn(
    `[storage:migrate] 另有 ${otherAssets.length} 个素材来自其他 bucket（${[...new Set(otherAssets.map((a) => a.bucket))].join("、")}），本脚本不处理，请人工确认。`,
  );
}

async function migrateOne(asset: (typeof localAssets)[number]): Promise<"ok" | "skip" | "fail"> {
  const source = path.join(localDir, asset.objectKey);

  let body: Buffer;
  try {
    body = await readFile(source);
  } catch {
    console.error(`[storage:migrate] ✗ ${asset.id} 本地文件缺失：${asset.objectKey}`);
    return "fail";
  }

  if (dryRun) {
    console.log(
      `[storage:migrate] → ${asset.objectKey} (${(asset.sizeBytes / 1024).toFixed(0)}KB)`,
    );
    return "ok";
  }

  try {
    await client.put(asset.objectKey, body, {
      mime: asset.mimeType,
      headers: { "x-oss-forbid-overwrite": "true" },
    });
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (code !== "FileAlreadyExists") {
      console.error(`[storage:migrate] ✗ ${asset.id} 上传失败：${code || String(error)}`);
      return "fail";
    }
    // 已存在：说明上次已搬过，直接回写元数据
  }

  await prisma.asset.update({ where: { id: asset.id }, data: { bucket } });
  console.log(`[storage:migrate] ✓ ${asset.objectKey}`);
  return "ok";
}

let ok = 0;
let failed = 0;

// 限并发 3，避免把内存与出口带宽打满
const queue = [...localAssets];
await Promise.all(
  Array.from({ length: Math.min(3, queue.length) }, async () => {
    while (queue.length > 0) {
      const asset = queue.shift();
      if (!asset) return;
      const result = await migrateOne(asset);
      if (result === "ok") ok += 1;
      else if (result === "fail") failed += 1;
    }
  }),
);

console.log(
  `[storage:migrate] 完成：成功 ${ok}，失败 ${failed}${dryRun ? "（dry-run 未写入）" : ""}`,
);
if (failed > 0) {
  console.error("[storage:migrate] 有失败项，修正后重跑即可（已搬过的不会重复上传）。");
  process.exit(1);
}

if (!dryRun) {
  console.log(
    "[storage:migrate] 下一步：把 STORAGE_DRIVER 改为 oss 并重启应用，然后上传一张图验证走 OSS。",
  );
}
