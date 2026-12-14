# OSS 对象存储接入（图片上传与下发）

目标：制作网页时上传的照片不再落服务器磁盘，而是写入阿里云 OSS；客户打开网页时图片由 OSS 直接下发，不占 ECS 带宽。

## 1. 架构结论

```
后台上传  ── multipart ──► 嗅探类型 ──► >5MB 压缩 ──► OSS put（私有 Bucket，随机 Key，禁止覆盖）
客户看页  ── 访问判定 ───► /api/public/love/:slug/assets/:id ──302──► OSS 限时签名 URL
后台预览  ── 会话校验 ───► /api/admin/assets/:id/content ──302──► OSS 限时签名 URL
删除素材  ── 摘除页面引用 ──► 软删元数据 ──► OSS delete（同步清掉对象）
```

三个关键取舍：

- **Bucket 必须私有**。公共读的 Bucket 一旦泄露 Key，任何人可直接遍历对象；私有 Bucket 下即使拿到 Key 也取不到内容。
- **下发用 302 跳签名地址，不用服务端转发字节**。之前代理方式的实现是「读进 Buffer 再吐给浏览器」，8MB 图会占 8MB 内存且吃掉 ECS 带宽；签名直读后 ECS 只承担一次 302，图片流量走 OSS，同时天然支持 Range 与 CDN。
- **访问判定在跳转之前完成**。未发布、已到期、素材未被页面引用的请求一律 404，不能靠猜 URL 看到内容。签名有效期默认 300 秒（`SIGNED_URL_TTL_SECONDS`），过期后旧链接自动失效。

签名地址的响应头被设置为 `cache-control: public, max-age=31536000, immutable`——对象 Key 是随机且不可变的，所以浏览器与 CDN 可以长期缓存同一张图，重复访问不再回源。

## 2. 阿里云侧操作

1. **创建 Bucket**：控制台 → 对象存储 OSS → Bucket 列表 → 创建。
   - 地域：选离客户最近的（如华东1 杭州 `oss-cn-hangzhou`），**与 ECS 地域无关**，但同地域内网传输更快。
   - 读写权限：**私有**。
   - 版本控制、归档：关闭。
2. **创建 RAM 子账号**：控制台 → 访问控制 RAM → 用户 → 创建用户 → 勾选「使用永久 AccessKey 访问」。
   - 只勾选 `AliyunOSSFullAccess` 太宽；更稳妥是自定义策略，只授权这个 Bucket：

```json
{
  "Version": "1",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["oss:PutObject", "oss:GetObject", "oss:DeleteObject", "oss:ListObjects"],
      "Resource": ["acs:oss:*:*:你的bucket名", "acs:oss:*:*:你的bucket名/*"]
    }
  ]
}
```

3. **记录 4 个值**：`OSS_REGION`、`OSS_BUCKET`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET`。Secret 只显示一次，务必立刻保存。
4. **跨域不用配**：图片通过 `<img>` 加载，不是 XHR；只有前端直传或 canvas 导出才需要 CORS 规则。当前是服务端上传，不需要。

## 2.5 上传压缩与删除同步

**压缩**（`src/server/storage/image-compress.ts`，sharp 实现）

- 只有超过 5MB 才动手，小图原字节落库，不做无谓重编码。
- 顺序：限长边 2560 → 逐级降质量 82→40 → 仍超标再缩边（1920/1600/1280/1024/800）。
- JPEG 保持 JPEG；PNG/WebP 转 WebP（保透明、体积收益最大）。
- 全程不放大、不裁切；压缩后仍超 5MB 才拒绝，并提示先手动压缩。
- 压缩后 `sizeBytes`、`mimeType`、`width/height` 都按真实产物写入，审计里额外记 `originalBytes`。
- 原图上限由 `MAX_IMAGE_SIZE_MB` 控制（默认 30MB），超过直接 413，避免超大文件打满内存。

实测：一张 17.96MB / 4200×3200 的 JPEG，压缩后 1.92MB / 2560×1950，观感无明显损失。

**删除同步**

- 编辑器里点「删除」：不需要先去配置里移除。服务端在同一事务里把该素材从封面、相册、背景音乐中摘掉（`removeAssetFromConfig`），软删元数据，然后删除 OSS 对象。
- 相册里「移出相册」并保存：`updatePage` 对比新旧配置的引用集合，差集交给 `purgeAssets` 清理，同样删 OSS 对象。
- 删除顺序是先提交数据库、再删对象：对象删失败只记日志，页面不会引用已删文件；反过来会导致页面挂图。
- 仍在被引用的素材（例如移出相册但同时设为封面）不会被清理。

## 3. 项目侧切换步骤

1. 填环境变量（本地 `.env.local`，服务器 `.env.production`）：

```env
STORAGE_DRIVER=oss
OSS_REGION=oss-cn-hangzhou
OSS_BUCKET=你的bucket
OSS_ACCESS_KEY_ID=LTAI...
OSS_ACCESS_KEY_SECRET=...
# 可选，自定义/加速域名时才填
OSS_ENDPOINT=
SIGNED_URL_TTL_SECONDS=300
```

2. **先自检凭据**（会做 put → head → get → 签名 → delete 完整往返，不打印密钥）：

```bash
npm run storage:check
```

失败时脚本会按错误码给出定位，例如 `InvalidAccessKeyId`、`SignatureDoesNotMatch`、`AccessDenied`、`NoSuchBucket`。

3. **迁移历史素材**（此前上传的图片都在本地磁盘 / 容器卷里，切驱动后必须搬过去）：

```bash
npm run storage:migrate -- --dry-run   # 先看清单
npm run storage:migrate                # 实际搬运并回写 Asset.bucket
```

脚本幂等：已存在的对象视为成功，中断后重跑安全；搬完后 `Asset.bucket` 全部等于你的 Bucket 名。

4. 重启应用，确认启动日志与健康检查：

```bash
curl -s http://127.0.0.1:3000/api/health   # data.storage 应为 "oss"
```

5. 验收清单：
   - 后台新建网页 → 上传一张图片 → 返回的 `asset.bucket` 是 Bucket 名（不是 `local`）。
   - 打开网页编辑器，缩略图正常显示。
   - 浏览器打开客户页，按住图片「在新标签打开」应看到地址是 `https://<bucket>.oss-cn-*.aliyuncs.com/objects/...&Signature=...`。
   - 等 5 分钟后再打开已缓存的签名地址会失效，但刷新页面能重新拿到新链接（这是预期行为）。
   - 后台删除素材后，OSS 上对应对象被删除（控制台核对）。

## 4. 回滚与风险

- **回滚到 local 不会自动把 OSS 上的对象搬回来**：所有图片都在 OSS，切回 local 后旧页面图片会 404。真要回滚，先把 OSS 对象下载回 `LOCAL_STORAGE_DIR` 同路径、把 `Asset.bucket` 改回 `local`，再切驱动。
- 过渡期兜底：元数据仍是 `bucket=local` 的素材，会继续从本地磁盘读（`readLocalObject`），所以「先切驱动、后跑迁移」的短暂窗口里页面不会立刻挂图；迁移跑完即全部走 OSS。
- 删除素材时物理删除失败**不阻断业务**（元数据已软删），残留对象需手工或按清单清理。

## 5. 可选优化（现在不做，按需再开）

- **OSS 图片处理**：`signatureUrl` 支持 `process: "image/resize,w_1080/format,webp/quality,q_80"`，能在下发时把 1.6MB 的 PNG 压成 100KB 级 WebP。当前页面用 `next/image unoptimized`，浏览器直接取原图；打开这个开关前要先确认 OSS 图片处理已开通，且老图纸质截图不受影响。
- **加速域名 + CDN**：把 `static.shiyuweb.cn` CNAME 到 OSS 加速域名，`OSS_ENDPOINT` 改成该域名，签名仍由服务端生成。注意域名同样需要备案。
- **生命周期规则**：给 `objects/` 前缀设置「碎片清理」，长期不用的对象可转低频存储；不要在 OSS 侧直接删对象，元数据以数据库为准。

## 6. 代码位置

| 文件 | 作用 |
| --- | --- |
| `src/server/storage/oss.ts` | OSS 驱动：put/get/remove/exists + `signedUrl` 签名 |
| `src/server/storage/index.ts` | 驱动装配、`storageBucket()`、`readLocalObject()` 过渡兜底 |
| `src/lib/asset-delivery.ts` | 直读/代理判定（纯函数，含单测） |
| `src/server/services/asset.service.ts` | `uploadAsset` 上传、`resolveAssetDelivery` 下发决策 |
| `src/app/api/public/love/[slug]/assets/[assetId]/route.ts` | 客户页素材：判定通过后 302 |
| `src/app/api/admin/assets/[id]/content/route.ts` | 后台素材：会话校验后 302 |
| `scripts/storage-check.ts` | 凭据与权限自检 |
| `scripts/storage-migrate.ts` | 本地 → OSS 历史素材迁移 |
| `src/server/storage/image-compress.ts` | 超过 5MB 的图片压缩（sharp） |
