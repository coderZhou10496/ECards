# IP 临时上线教程（Alibaba Cloud Linux 3 · 等保三级版 · 零基础）

> 适用场景：域名 `shiyuweb.cn` 备案还在审批，先用 **`http://<ECS公网IP>`** 从外网访问。
> 你的服务器系统：**Alibaba Cloud Linux 3.2104 LTS 64位 等保2.0三级版**（RHEL 8 系，包管理用 `dnf`）。
> 上线后：
>
> - 商家后台 `http://<ECS公网IP>/admin/login`
> - 客户展示页 `http://<ECS公网IP>/love/<slug>`
>
> 备案通过后切回域名 + HTTPS，见《阶段7-上线部署.md》第 6、7、9 节。

整个流程约 20–30 分钟（首次构建镜像要 5–15 分钟，看网络）。

---

## 开始前先拿到 3 样东西

| 东西 | 在哪找 |
| --- | --- |
| **ECS 公网 IP** | 阿里云控制台 → 云服务器 ECS → 实例 → 点实例名 → 「IP 地址」里的**公网 IP**（形如 `47.98.xx.xx`） |
| **怎么登录服务器** | 实例详情页右上角「远程连接」→ **Workbench 远程连接**（网页终端，最省事）。用户名 `root`，密码是买服务器时设的实例密码；忘了可以「重置实例密码」，重置后需重启实例 |
| **OSS 4 个值** | 在你 Mac 上打开 `/Users/jianzhou/Desktop/Personal/ECards/.env.local`，看 `OSS_REGION`、`OSS_BUCKET`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET` |

> 等保三级版镜像本身做了安全加固（开启了 firewalld、SELinux、口令策略等），下面每一步已经把这些算进去了，照做即可。

---

## 第 1 步：安全组放行 80 端口（阿里云网页操作）

1. 控制台 → 云服务器 ECS → 实例 → 点进你的实例 → **安全组** 标签 → 点安全组名称 → **入方向** → **手动添加**
2. 填一条：
   - 优先级：`1`
   - 协议类型：`自定义 TCP`
   - 端口范围：`80/80`
   - 授权对象：`0.0.0.0/0`
   - 描述：`网站`
3. 点保存。

> 不要放行 `3000`（应用只监听服务器本机，由 Nginx 转发）和 `5432`（数据库只在 Docker 内网）。
> 以后切 HTTPS 时再加一条 `443/443`。

---

## 第 2 步：登录服务器

**方式 A（推荐）**：实例详情页 → 「远程连接」→ Workbench 远程连接 → 看到 `[root@iZxxxx ~]#` 就对了。
**方式 B**：Mac 打开「终端」，输入 `ssh root@你的公网IP`，第一次会问 `yes/no` 输 `yes`，再输密码（输密码时屏幕不显示字符，正常）。

> 如果等保版提示不允许 root 远程登录，用 Workbench 方式进（或把提示截图发我）。

---

## 第 3 步：安装 Docker、Nginx、Git

把下面整段**复制粘贴**到服务器终端，回车，等它跑完（约 2–3 分钟）：

```bash
dnf install -y git nginx dnf-plugins-core
dnf config-manager --add-repo https://mirrors.aliyun.com/docker-ce/linux/centos/docker-ce.repo
dnf install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
```

验证（都能打印出版本号就对了）：

```bash
docker --version
docker compose version
nginx -v
git --version
```

> 如果 `dnf install docker-ce` 提示找不到软件包或 404（系统版本号与源不匹配），先执行下面这行再重试安装：
>
> ```bash
> sed -i 's|\$releasever|8|g' /etc/yum.repos.d/docker-ce.repo && dnf makecache
> ```

设置时区，并检查内存：

```bash
timedatectl set-timezone Asia/Shanghai
free -h
```

如果 `Mem` 那一行总量 **小于 2G**，执行下面一行添加 2G 交换空间（构建镜像时防止内存不够被系统杀掉）：

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

再确认一下防火墙是开着的（等保版默认开启），后面第 9 步会放行 80：

```bash
systemctl status firewalld --no-pager | head -3
```

---

## 第 4 步：把代码拉到服务器

仓库现在是私有的，两种方式任选其一：

### 方式 A：把仓库改成公开（推荐，最简单）

1. 浏览器打开 `https://github.com/coderZhou10496/ECards/settings`
2. 拉到页面最底部 **Danger Zone** → **Change visibility** → **Make public** → 按提示输入仓库名确认
3. 回到服务器终端执行：

```bash
cd /root
git clone https://github.com/coderZhou10496/ECards.git shiyu
```

> 仓库历史里没有任何密钥文件（`.env.local` 从未提交到 GitHub），改公开不会泄露密码。

### 方式 B：保持私有，用 GitHub 令牌

1. 浏览器打开 `https://github.com/settings/tokens` → **Tokens (classic)** → **Generate new token (classic)**
2. Note 填 `shiyu`，Expiration 选 30 days，勾选 **`repo`**，点 Generate → 复制以 `ghp_` 开头的串（只显示一次）
3. 在服务器执行（把 `ghp_xxx` 换成你的令牌）：

```bash
cd /root
git clone https://ghp_xxx@github.com/coderZhou10496/ECards.git shiyu
```

4. 克隆成功后，把令牌从仓库地址里去掉：

```bash
cd /root/shiyu && git remote set-url origin https://github.com/coderZhou10496/ECards.git
```

克隆完检查：`ls /root/shiyu`，应能看到 `Dockerfile`、`docker-compose.prod.yml`、`deploy`、`prisma` 等。

---

## 第 5 步：生成 3 个随机串

```bash
openssl rand -base64 32 | tr -dc 'A-Za-z0-9' | head -c 40; echo
```

**执行 3 次**，把三次输出分别记作：

| 顺序 | 用途 |
| --- | --- |
| 第 1 个 | 数据库密码（40 位随机串） |
| 第 2 个 | `AUTH_SECRET`（会话签名密钥，要求 ≥32 位） |
| 第 3 个 | `CRON_SECRET` |

> 另外准备一个**后台初始密码**（自己定）：至少 10 位，且要包含字母、数字、符号中的至少两类，例如 `Shiyu@2026init`。首次登录后会强制改掉它。

---

## 第 6 步：写生产配置文件 `.env.production`

把下面整段复制粘贴到服务器终端，回车后会依次问你 7 个问题，把第 5 步记下的值粘贴进去即可（**不要包含空格和 `$` 符号**）：

```bash
cd /root/shiyu

read -rp "1/7 ECS 公网 IP（如 47.98.12.34）: " IP
read -rp "2/7 数据库密码（第 1 个随机串）: " PG_PW
read -rp "3/7 AUTH_SECRET（第 2 个随机串）: " AUTH_SECRET
read -rp "4/7 CRON_SECRET（第 3 个随机串）: " CRON_SECRET
read -rp "5/7 后台初始密码（自己定，≥10位）: " ADMIN_PW
read -rp "6/7 OSS_ACCESS_KEY_ID: " OSS_AK
read -rp "7/7 OSS_ACCESS_KEY_SECRET: " OSS_SK

cat > .env.production <<EOF
NODE_ENV=production
APP_URL=http://$IP
APP_TIMEZONE=Asia/Shanghai
LOG_LEVEL=info

ENABLE_MULTI_DOMAIN=false
SITE_URL=http://$IP
LOVE_URL=http://$IP
ADMIN_URL=http://$IP

DATABASE_URL=postgresql://ecards:$PG_PW@postgres:5432/ecards?schema=public
POSTGRES_USER=ecards
POSTGRES_PASSWORD=$PG_PW
POSTGRES_DB=ecards

AUTH_SECRET=$AUTH_SECRET
SESSION_TTL_HOURS=8
ADMIN_INIT_USERNAME=owner
ADMIN_INIT_PASSWORD=$ADMIN_PW
ADMIN_INIT_DISPLAY_NAME=负责人

STORAGE_DRIVER=oss
LOCAL_STORAGE_DIR=/data/storage
OSS_REGION=oss-cn-beijing
OSS_BUCKET=shiyuweb
OSS_ENDPOINT=
OSS_ACCESS_KEY_ID=$OSS_AK
OSS_ACCESS_KEY_SECRET=$OSS_SK
SIGNED_URL_TTL_SECONDS=300
UPLOAD_URL_TTL_SECONDS=600

MAX_IMAGE_SIZE_MB=30
MAX_AUDIO_SIZE_MB=10
CRON_SECRET=$CRON_SECRET
EOF

chmod 600 .env.production
grep -E "^(APP_URL|LOVE_URL|ADMIN_URL|OSS_BUCKET|OSS_REGION)=" .env.production
```

最后一行应打印 5 行，其中 4 个 URL 都是 `http://你的公网IP`（**不要加结尾斜杠**，也不要写 `:80`）。

> 想手动改的话：`vi .env.production`（按 `i` 进入编辑，改完按 `Esc`，输入 `:wq` 回车保存退出）。

---

## 第 7 步：构建并启动（首次 5–15 分钟）

```bash
cd /root/shiyu
alias dc='docker compose -f docker-compose.prod.yml'
dc up -d --build
```

> 构建时屏幕会滚很多日志，**不要按 Ctrl+C**。编排里已默认使用国内镜像站（`docker.m.daocloud.io`）和 npmmirror，不用再手动配加速器。

构建结束、容器启动后，等半分钟到一分钟做健康检查：

```bash
dc ps
curl http://127.0.0.1:3000/api/health
```

- `dc ps` 里 `shiyu-web` 应显示 `Up ... (healthy)`；刚开始是 `(health: starting)` 属正常，隔几秒再看
- 健康检查应返回类似 `{"success":true,"data":{"status":"ok","database":"up","storage":"oss",...}}`

如果 `web` 不是 healthy，看日志（最后 50 行）：

```bash
dc logs web --tail=50
```

---

## 第 8 步：初始化管理员账号和模板（只做一次）

```bash
dc exec web npx prisma db seed
```

看到类似输出就成功了：

```
[seed] 已创建负责人账号：owner（首次登录须修改密码）
[seed] 系统配置就绪：3 项
[seed] 完成：模板 1 个，管理员 1 个，客户 0 个
```

---

## 第 9 步：配置 Nginx + 防火墙 + SELinux

Alibaba Cloud Linux 自带的 `/etc/nginx/nginx.conf` 里有一个默认站点会抢 80 端口，所以这里用一份干净的配置覆盖它（先备份原文件）：

```bash
cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.bak

cat > /etc/nginx/nginx.conf <<'EOF'
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log notice;
pid /run/nginx.pid;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';
    access_log /var/log/nginx/access.log main;
    sendfile on;
    keepalive_timeout 65;
    client_max_body_size 40m;
    include /etc/nginx/conf.d/*.conf;
}
EOF

cp /root/shiyu/deploy/nginx/shiyuweb-ip.conf /etc/nginx/conf.d/shiyuweb.conf
nginx -t
systemctl enable --now nginx
systemctl reload nginx
```

**防火墙放行 80**（firewalld 在等保版默认开启）：

```bash
firewall-cmd --permanent --add-service=http
firewall-cmd --reload
firewall-cmd --list-services
```

**SELinux 放行 Nginx 转发到本机 3000**（不然访问会 502）：

```bash
getenforce
```

- 输出 `Enforcing` 或 `Permissive` → 执行：

```bash
setsebool -P httpd_can_network_connect 1
systemctl restart nginx
```

- 输出 `Disabled` → 跳过这条。

最后本机验证一下：

```bash
curl -I http://127.0.0.1/admin/login
```

应返回 `HTTP/1.1 200 OK`。

---

## 第 10 步：浏览器验收

1. Mac 浏览器打开 **`http://<公网IP>/admin/login`**
2. 账号 `owner`，密码 = 第 6 步填的「后台初始密码」
3. 首次登录会跳到「修改密码」页，设一个新密码（≥10 位，字母、数字、符号中至少两类）
4. 进入仪表盘 → 新建客户 → 新建订单 → 创建网页 → 上传图片（验证 OSS）→ 保存并发布
5. 点「客户链接与二维码」：链接应是 `http://<公网IP>/love/xxxx`
6. 用**手机流量**打开这个链接，能看到页面和图片；手机扫码也能直达（二维码内容同样是 IP 地址）

全部走通 = 上线成功。

---

## 常见问题

**1. 第 3 步 `dnf install docker-ce` 报 404 / 找不到软件包 / 缺少依赖**
先执行 `sed -i 's|\$releasever|8|g' /etc/yum.repos.d/docker-ce.repo && dnf makecache`，再重新 `dnf install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin`。若提示缺 `container-selinux`，先 `dnf install -y container-selinux` 再重试安装。

**2. 第 7 步构建卡住 / 报 TLS handshake timeout、i/o timeout**
多半是拉镜像或 npm 包超时，重试一次 `dc up -d --build` 即可（已完成的层有缓存）。还不行就换镜像站：

```bash
export NODE_IMAGE=docker.1ms.run/library/node:22-bookworm-slim
dc up -d --build
```

**3. 构建到 `npm run build` 被 Killed（内存不足）**
执行 `free -h` 看内存；回第 3 步加 2G swap 后重试。

**4. 访问 `http://<公网IP>` 出现 502 Bad Gateway，且 `curl -I http://127.0.0.1/admin/login` 本机正常**
是 SELinux 拦了 Nginx 的转发：`setsebool -P httpd_can_network_connect 1 && systemctl restart nginx`，然后重试。

**5. 访问 `http://<公网IP>` 超时 / 打不开**
按顺序查：安全组 80 是否放行（第 1 步）；服务器上 `firewall-cmd --list-services` 里有没有 `http`（第 9 步）；`systemctl status nginx` 是否 active；`curl -I http://127.0.0.1/admin/login` 本机是否 200。

**6. `shiyu-web` 一直重启，日志里有 `P1000: Authentication failed`**
`DATABASE_URL` 里的密码和 `POSTGRES_PASSWORD` 不一致，或者你在首次启动后改过 `POSTGRES_PASSWORD`（数据库密码只在第一次创建数据卷时生效，之后改文件不会改库里的密码）。如果还没录入业务数据，清空重来：

```bash
dc down -v
# 重新检查 .env.production，再：
dc up -d
dc exec web npx prisma db seed
```

> `down -v` 会清空数据库！已经开始录数据后不要用，遇到报错贴给我帮你改库密码。

**7. 登录或保存时报「请求来源校验失败」**
`.env.production` 的 `ADMIN_URL` 和浏览器地址栏的地址必须完全一致（`http://公网IP`，不带斜杠、不带 `:80`）。改完执行 `dc up -d` 让配置生效。另外 HTTP 阶段不要用 `https://` 去访问 IP。

**8. 上传图片报 413**
Nginx 上传体积上限没生效：确认 `/etc/nginx/nginx.conf` 与 `/etc/nginx/conf.d/shiyuweb.conf` 里都有 `client_max_body_size 40m;`，然后 `nginx -s reload`。

**9. GitHub 克隆超时 / 要求输入密码**
仓库是私有的：按第 4 步改公开，或用令牌方式。若克隆超时，重试前先 `rm -rf /root/shiyu`。

---

## 日常维护

```bash
# 进项目目录并设置快捷命令（每次重连终端要重新执行 alias 那一行）
cd /root/shiyu
alias dc='docker compose -f docker-compose.prod.yml'

# 看应用日志
dc logs -f web --tail=100

# 重启
dc restart

# 更新代码并重新部署（以后改了代码推到 GitHub 后执行）
git pull && dc up -d --build

# 停止（不删数据；千万不要加 -v）
dc down

# 数据库备份（存到 /root/backup）
mkdir -p /root/backup
dc exec -T postgres pg_dump -U ecards ecards | gzip > /root/backup/db-$(date +%F).sql.gz
```

图片存在阿里云 OSS，不需要随服务器备份；数据库数据在 Docker 卷 `shiyu-pgdata` 里，删容器不删卷。

---

## 备案通过后切回域名

1. 阿里云云解析加两条 A 记录：`www` → 公网 IP，`@` → 公网 IP
2. 改 `.env.production`：`APP_URL` / `SITE_URL` / `LOVE_URL` / `ADMIN_URL` 全部改成 `https://www.shiyuweb.cn`
3. Nginx 配置换成 `deploy/nginx/shiyuweb-single.conf`（保留 `/etc/nginx/nginx.conf` 上面那份即可，它已 include conf.d），`firewall-cmd --permanent --add-service=https && firewall-cmd --reload`，安装 certbot 签证书
4. `dc up -d` 重启

完整步骤见《阶段7-上线部署.md》第 6–9 节。