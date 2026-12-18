# 青理知库（QUT-Hub）生产部署与运维指南

本文档面向 **阿里云 ECS（推荐 2核4G）+ PostgreSQL + Gotenberg + 阿里云 OSS + 阿里云百炼** 真实线上部署。

---

## 1. 服务器环境准备

1. 安装 Docker 与 Docker Compose 插件：
   - Ubuntu / Debian：`apt update && apt install -y docker.io docker-compose-plugin nginx certbot python3-certbot-nginx`
2. 克隆代码并准备 `.env`：
   ```bash
   cp .env.example .env
   ```
3. 务必修改 `.env` 中的生产密钥与配置：
   - `AUTH_SECRET`：使用 `openssl rand -hex 32` 生成 64 位随机十六进制密钥（**生产环境严禁使用默认示例值**）；
   - `AUTH_COOKIE_SECURE="true"`（启用 HTTPS 后必须设为 `"true"`）；
   - `POSTGRES_PASSWORD`：替换为强密码，并同步保持 `DATABASE_URL` 中的密码一致；
   - `STORAGE_DRIVER="oss"`：填写 `ALIYUN_OSS_REGION`、`ALIYUN_OSS_BUCKET`、`ALIYUN_OSS_ACCESS_KEY_ID`、`ALIYUN_OSS_ACCESS_KEY_SECRET`、`ALIYUN_OSS_ENDPOINT`；
   - `AI_API_KEY`：填写阿里云百炼 API Key（`AI_MODEL_REVIEW="qwen3.5-flash"`、`AI_MODEL_OCR="qwen-vl-ocr"`），部署后可在 `/admin` 点击「测试连通性」后再开启。

---

## 2. 一键构建与启动

首次启动时可临时开启 `AUTO_SEED=true` 自动导入青岛理工大学初始校区/课程及管理员账号（**导入后立即将 `.env` 改回 `AUTO_SEED=false` 并修改默认管理员密码**）：

```bash
AUTO_SEED=true docker compose -f docker-compose.prod.yml up -d --build
```

检查服务健康状态：

```bash
docker compose -f docker-compose.prod.yml ps
curl -s http://127.0.0.1:3000/api/health
```

> **安全提醒**：若首次部署开启 `AUTO_SEED=true` 且未设置 `SEED_ADMIN_PASSWORD` / `SEED_MANAGER_PASSWORD`，系统会自动生成随机强密码并打印在 `docker logs quthub-prod-web` 中，首次登录后请务必修改密码或通过管理后台撤销测试账号。

---

## 3. Nginx 反向代理与 HTTPS 示例

```nginx
server {
    listen 80;
    server_name your-domain.cn;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.cn;

    client_max_body_size 35M;

    # ssl_certificate /etc/letsencrypt/live/your-domain.cn/fullchain.pem;
    # ssl_certificate_key /etc/letsencrypt/live/your-domain.cn/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 4. 上线前合规与备份检查清单

- **备案合规**：完成工信部 ICP 备案与公安联网备案，在页面底部/说明中公示备案号。
- **版权与内容红线**：
  - 严禁上传未公开泄密试卷、整本扫描盗版教材及违法违规内容；
  - 所有公开资料详情页均已内置「侵权 / 违规举报」入口，管理员可在 `/review?tab=reports` 秒级下架或申诉恢复。
- **每日数据库备份**：
  ```bash
  docker exec quthub-prod-postgres pg_dump -U quthub quthub | gzip > "backup_$(date +%F).sql.gz"
  ```
- **平滑升级**：
  ```bash
  git pull origin main
  docker compose -f docker-compose.prod.yml up -d --build
  ```
