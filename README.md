# 时屿 · 专属纪念网页平台

为重要的人和重要的日子，制作一张只属于他们的纪念网页：商家在后台完成客户、订单、素材与网页配置，交付一条专属链接与二维码；客户在手机端（含微信内置浏览器）打开即可浏览。

技术栈：Next.js 16（App Router）+ TypeScript + Tailwind CSS 4 + PostgreSQL 17 + Prisma 7 + 阿里云 OSS。

## 环境要求

- Node.js ≥ 22.11（当前开发机 v22.23.2）
- npm 10+
- Docker Desktop（本地 PostgreSQL；Apple Silicon 版）

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 准备环境变量（复制后填入真实值；.env.local 不会入库）
cp .env.example .env.local

# 3. 启动本地数据库
npm run db:up

# 4. 生成 Prisma Client 并执行迁移
npx prisma generate
npm run db:migrate

# 5. 写入种子数据（模板 love-v1 + 一个负责人账号 + 默认配置）
npm run db:seed

# 6. 启动开发服务器
npm run dev

# 7.（可选）生成一条演示数据：一个已发布的恋爱纪念日网页
npm run demo:page
```

打开 http://localhost:3000 查看站点首页；后台入口 `/admin/login`（客户 / 订单 / 网页 / 模板 / 日志）。
客户展示页为 `/love/[slug]`，已登录管理员可加 `?preview=1` 预览草稿；`/expired`、`/unavailable` 是状态页。

## 域名与接口归属

生产按《时屿域名体系规范》使用一个主域 + 二级域，同一份 Next.js 应用按 Host 分流（本地 `localhost` 免配置）：

| 域名 | 用途 |
| --- | --- |
| `shiyuweb.cn` | 301 到 `www` |
| `www.shiyuweb.cn` | 品牌官网首页 |
| `love.shiyuweb.cn` | 客户展示页 `/love/[slug]`、`/expired`、`/unavailable` |
| `admin.shiyuweb.cn` | 后台 `/admin/*`，根路径 301 到 `/admin/dashboard` |
| `static.shiyuweb.cn` | 静态资源（阶段 6 接入 OSS 后启用） |

接口按域隔离：管理接口统一 `/api/admin/*`（仅 `admin` 域可达），客户侧公开接口统一 `/api/public/*`。本地开发默认 `ENABLE_MULTI_DOMAIN=false`，全部路径可直接访问；生产设 `ENABLE_MULTI_DOMAIN=true` 并配置 `SITE_URL` / `LOVE_URL` / `ADMIN_URL`（必须 https 且互不相同）。客户链接与二维码只从 `LOVE_URL` 生成，禁止用请求 Host 拼接。

详见 `docs/域名体系适配.md`。

## 常用脚本

| 脚本 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发（Turbopack） |
| `npm run build` | 生成 Prisma Client 并生产构建 |
| `npm run typecheck` | TypeScript 严格类型检查 |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm test` | Vitest 单元测试 |
| `npm run test:integration` | Vitest 集成测试（需要 PostgreSQL） |
| `npm run test:e2e` | Playwright 端到端测试（需要 dev 服务器与本机 Chrome） |
| `npm run db:up` / `db:down` | 启动 / 停止本地 PostgreSQL |
| `npm run db:migrate` | 生成并应用迁移（开发） |
| `npm run db:deploy` | 应用迁移（生产，只执行不生成） |
| `npm run db:seed` | 写入种子数据（幂等） |
| `npm run db:reset` | 重置数据库并重新种子（仅本地） |
| `npm run demo:page` | 生成本地演示网页（演示客户 + 已发布页 + 示例图），打印客户页与后台地址 |
| `npm run demo:clean` | 删除演示数据（只删带演示标记的客户/订单/网页/素材） |

## 目录结构

```text
src/
├── app/           页面与 Route Handlers（/admin 后台、/love/[slug] 客户页）
├── components/    通用 UI 组件
├── features/      按业务模块组织的页面组件与主题模板
├── server/        仅服务端：db / auth / services / validators / utils
├── lib/           通用工具与环境变量校验
└── types/         共享类型
prisma/            数据库 Schema、迁移与种子数据
docs/              架构与接口文档
```

分层约定：`route.ts` 只做「解析 → 校验 → 调 service → 统一响应」；业务规则与事务在 `server/services`；页面组件不得直接访问数据库。

## 安全约定（摘要）

- 密钥、连接串、OSS 凭据只存在于环境变量，禁止写入源码或 `NEXT_PUBLIC_*`。
- 密码使用 Argon2id 哈希；会话为数据库会话 + HttpOnly Cookie，可即时撤销。
- 客户网页通过 22 位随机 slug 访问，有效期与状态由服务端判定，前端计时器仅用于展示。
- 所有管理接口在服务端校验会话与角色，不依赖前端隐藏按钮。

## 阶段进展

| 阶段 | 内容 | 交付记录 |
| --- | --- | --- |
| 1 | 项目审查与架构设计 | `docs/阶段1-架构设计.md` |
| 2 | 项目初始化（Next 16 + Prisma 7 + PostgreSQL 17） | `docs/阶段2-初始化记录.md` |
| 3 | 管理员认证、会话与权限矩阵 | `docs/阶段3-认证与后台.md` |
| 4 | 客户 / 订单 / 模板 / 网页 / 素材后台 | `docs/阶段4-核心业务后台.md` |
| 5 | 客户展示端：love-v1 模板、访问拦截、移动端适配、e2e | `docs/阶段5-客户展示模板.md` |
| — | 域名体系适配：Host 分流、`/api/admin/*` 隔离、地址外置 | `docs/域名体系适配.md` |
| 6 | 网页发布/下架/归档、二维码、OSS 私有 Bucket 受控访问 | `docs/阶段6-网页发布与文件存储.md` |

完整规范见 `时屿前后端开发规范.md`，阶段设计见 `docs/阶段1-架构设计.md`。
