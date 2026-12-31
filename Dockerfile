# 时屿 —— 生产镜像
# 采用「完整 Node 运行时」而非 standalone 精简副本：镜像大一些，但 prisma CLI / seed / tsx 都在，
# 迁移与初始化可以直接在容器内跑，运维步骤最少。
# 构建：docker compose -f docker-compose.prod.yml build
#
# 两个构建参数用于国内服务器（Docker Hub / npmjs 直连慢或不通）：
#   NODE_IMAGE    基础镜像，可换成镜像站，例如 docker.m.daocloud.io/library/node:22-bookworm-slim
#   NPM_REGISTRY  npm 源，默认 npmmirror
ARG NODE_IMAGE=node:22-bookworm-slim
ARG NPM_REGISTRY=https://registry.npmmirror.com

FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# 先只拷依赖清单，利用层缓存
COPY package.json package-lock.json ./
RUN npm config set registry "${NPM_REGISTRY}" && npm ci

# 拷源码后构建（build 脚本已包含 prisma generate）
COPY . .

# 构建期占位变量：prisma.config.ts 需要 DATABASE_URL 才能 generate，
# next build 会以 production 加载 env 校验（AUTH_SECRET/CRON_SECRET 必填）。
# 用行内变量注入，不写进镜像层；运行时以 .env.production 为准。
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" \
    AUTH_SECRET="build-time-placeholder-secret-32-chars-min" \
    CRON_SECRET="build-time-placeholder-cron" \
    APP_URL="http://localhost:3000" \
    npm run build

FROM ${NODE_IMAGE} AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000

# tzdata：容器内时区按 Asia/Shanghai 处理，便于日志与日期理解
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl tzdata ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
# 模板图片、图标等静态资源必须进入运行镜像，否则页面能打开但图片全部 404
COPY --from=build /app/public ./public
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/package-lock.json ./package-lock.json
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/tsconfig.json ./tsconfig.json
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
# seed 与 prisma 生成产物都引用 src/，必须带上
COPY --from=build /app/src ./src
COPY --from=build /app/scripts ./scripts

COPY deploy/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

# 本地存储目录（生产由 compose 挂载卷持久化）
RUN mkdir -p /data/storage

EXPOSE 3000

# 健康检查：走应用自身的 /api/health，避免误判
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
