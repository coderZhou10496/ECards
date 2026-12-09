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
```

打开 http://localhost:3000 查看站点首页，后台入口 `/admin/login`（阶段 3 交付；客户 / 订单 / 网页 / 模板 / 日志见阶段 4）。

## 常用脚本

| 脚本 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发（Turbopack） |
| `npm run build` | 生成 Prisma Client 并生产构建 |
| `npm run typecheck` | TypeScript 严格类型检查 |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm test` | Vitest 单元测试 |
| `npm run test:e2e` | Playwright 端到端测试（阶段 5 起） |
| `npm run db:up` / `db:down` | 启动 / 停止本地 PostgreSQL |
| `npm run db:migrate` | 生成并应用迁移（开发） |
| `npm run db:deploy` | 应用迁移（生产，只执行不生成） |
| `npm run db:seed` | 写入种子数据（幂等） |
| `npm run db:reset` | 重置数据库并重新种子（仅本地） |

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

完整规范见 `时屿前后端开发规范.md`，阶段设计见 `docs/阶段1-架构设计.md`。
