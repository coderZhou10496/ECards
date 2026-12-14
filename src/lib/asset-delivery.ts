/**
 * 素材下发方式判定（纯函数，前后端均可安全导入，便于单测）。
 *
 * direct：素材确实存在于当前直读驱动（OSS），生成限时签名 URL，浏览器/图片优化器直连 OSS；
 * proxy ：其余情况（本地驱动、或元数据仍指向旧存储），由服务端鉴权代理下发。
 */
export type AssetDeliveryDecision = "direct" | "proxy";

export function decideAssetDelivery(input: {
  driverSupportsSignedUrl: boolean;
  assetBucket: string;
  currentBucket: string;
}): AssetDeliveryDecision {
  if (!input.driverSupportsSignedUrl) return "proxy";
  if (!input.assetBucket) return "proxy";
  // 只有元数据记录的 bucket 与当前驱动一致，才保证签名地址能取到对象
  return input.assetBucket === input.currentBucket ? "direct" : "proxy";
}
