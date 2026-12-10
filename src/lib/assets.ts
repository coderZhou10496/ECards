/** 素材访问地址：统一走需要鉴权的受控代理，不暴露本地磁盘或 OSS 真实路径 */
export function assetContentUrl(assetId: string): string {
  return `/api/admin/assets/${assetId}/content`;
}
