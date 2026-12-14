#!/bin/sh
# 容器启动脚本：先应用数据库迁移，再启动 Next.js
# 迁移失败直接退出（set -e），避免带病启动；migrate deploy 是幂等的，可重复执行。
set -e

echo "[entrypoint] 应用数据库迁移…"
npx prisma migrate deploy

echo "[entrypoint] 启动 Next.js（端口 ${PORT:-3000}）"
exec node node_modules/next/dist/bin/next start -p "${PORT:-3000}" -H 0.0.0.0
