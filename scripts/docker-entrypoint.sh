#!/bin/sh
set -e

echo "[entrypoint] 正在执行数据库迁移..."
npx prisma migrate deploy

if [ "${AUTO_SEED:-false}" = "true" ]; then
  echo "[entrypoint] AUTO_SEED=true，正在执行初始化种子数据..."
  node prisma/seed.cjs
fi

echo "[entrypoint] 启动 QUT-Hub 服务..."
exec node server.js
