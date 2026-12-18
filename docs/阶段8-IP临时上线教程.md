# IP 临时上线教程（ECS + Docker，零基础版）

> 适用场景：域名 `shiyuweb.cn` 备案还在审批，先用 **`http://<ECS公网IP>`** 从外网访问。
> 上线后：
>
> - 商家后台 `http://<ECS公网IP>/admin/login`
> - 客户展示页 `http://<ECS公网IP>/love/<slug>`
>
> 备案通过后切回域名 + HTTPS，见《阶段7-上线部署.md》第 6、7、9 节。

整个流程约 20–30 分钟（首次构建镜像要 5–15 分钟，看网络）。

---

## 开始前先拿到 4 样东西

| 东西 | 在哪找 |
| --- | --- |
| **ECS 公网 IP** | 阿里云控制台 → 云服务器 ECS → 实例 → 点实例名 → 「IP 地址」里的**公网 IP**（形如 `47.98.xx.xx`） |
| **怎么登录服务器** | 实例详情页右上角「远程连接」→ **Workbench 远程连接**（网页终端，最省事）。用户名 `root`，密码是买服务器时设的实例密码；忘了可以「重置实例密码」，重置后需重启实例 |
| **服务器系统** | 实例详情页的「操作系统」。本教程按 **Ubuntu 22.04 / 24.04** 写；如果是 Alibaba Cloud Linux / CentOS，先别照做，把系统名称发我 |
| **OSS 4 个值** | 在你 Mac 上打开 `/Users/jianzhou/Desktop/Personal/ECards/.env.local`，看 `OSS_REGION`、`OSS_BUCKET`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET` |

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

**方式 A（推荐）**：实例详情页 → 「远程连接」→ Workbench 远程连接 → 看到 `root@iZxxxx:~#` 就对了。
**方式 B**：Mac 打开「终端」，输入 `ssh root@你的公网IP`，第一次会问 `yes/no` 输 `yes`，再输密码（输密码时屏幕不显示字符，正常）。

---

## 第 3 步：安装 Docker、Nginx、Git

把下面整段**复制粘贴**到服务器终端，回车，等它跑完（约 1–2 分钟）：

```bash
apt update
apt install -y ca-certificates curl gnupg git nginx
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://mirrors.aliyun.com/docker-ce/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://mirrors.aliyun.com/docker-ce/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

验证（都能打印出版本号就对了）：

```bash
docker --version
docker compose version
nginx -v
git --version
```

设置时区，并检查内存：

```bash
timedatectl set-timezone Asia/Shanghai
free -h
```

如果 `Mem` 那一行总量 **小于 2G**，执行下面一行添加 2G 交换空间（构建镜像时防止内存不够被系统杀掉）：

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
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

4. 克隆成功后，把令牌从仓库地址里去掉（令牌离开屏幕后就找不回来了，注意保存或失效重出）：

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

> 想手动改的话：`nano .env.production`，改完 `Ctrl+O` 回车保存、`Ctrl+X` 退出。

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

## 第 9 步：配置 Nginx（用 80 端口对外提供访问）

```bash
cp /root/shiyu/deploy/nginx/shiyuweb-ip.conf /etc/nginx/conf.d/shiyuweb.conf
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable --now nginx
systemctl reload nginx
curl -I http://127.0.0.1/admin/login
```

最后一条应返回 `HTTP/1.1 200 OK`（在 `HTTP/1.1 307` 后的那个 /admin/login 页面也可能是 200，看到 200 即可）。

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

**1. 第 7 步构建卡住 / 报 TLS handshake timeout、i/o timeout**
多半是拉镜像或 npm 包超时，重试一次 `dc up -d --build` 即可（已完成的层有缓存）。还不行就换个镜像站：

```bash
export NODE_IMAGE=docker.1ms.run/library/node:22-bookworm-slim
dc up -d --build
```

**2. 构建到 `npm run build` 被 Killed（内存不足）**
执行 `free -h` 看内存；回第 3 步加 2G swap 后重试。

**3. `shiyu-web` 一直重启，日志里有 `P1000: Authentication failed`**
`DATABASE_URL` 里的密码和 `POSTGRES_PASSWORD` 不一致，或者你在首次启动后改过 `POSTGRES_PASSWORD`（数据库密码只在第一次创建数据卷时生效，之后改文件不会改库里的密码）。如果还没录入业务数据，清空重来：

```bash
dc down -v
# 重新检查 .env.production，再：
dc up -d
dc exec web npx prisma db seed
```

> `down -v` 会清空数据库！已经开始录数据后不要用，改为告诉我报错来帮你改库密码。

**4. 浏览器打不开 `http://<公网IP>`**
依次查：安全组 80 是否放行（第 1 步）；服务器上 `systemctl status nginx` 是否绿色；`curl -I http://127.0.0.1/admin/login` 本机是否 200。

**5. 登录或保存时报「请求来源校验失败」**
`.env.production` 的 `ADMIN_URL` 和浏览器地址栏的地址必须完全一致（`http://公网IP`，不带斜杠、不带 `:80`）。改完执行 `dc up -d` 让配置生效。另外 HTTP 阶段不要用 `https://` 去访问 IP。

**6. 上传图片报 413**
Nginx 上传体积上限没生效：确认 `/etc/nginx/conf.d/shiyuweb.conf` 里是 `client_max_body_size 40m;`，然后 `nginx -s reload`。

**7. GitHub 克隆超时**
重新执行一次 clone（先 `rm -rf /root/shiyu`），或改用第 4 步方式 B。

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

# 数据库备份（在服务器上执行，存到 /root/backup）
mkdir -p /root/backup
dc exec -T postgres pg_dump -U ecards ecards | gzip > /root/backup/db-$(date +%F).sql.gz
```

图片存在阿里云 OSS，不需要随服务器备份；数据库数据在 Docker 卷 `shiyu-pgdata` 里，删容器不删卷。

---

## 备案通过后切回域名

1. 阿里云云解析加两条 A 记录：`www` → 公网 IP，`@` → 公网 IP
2. 改 `.env.production`：`APP_URL` / `SITE_URL` / `LOVE_URL` / `ADMIN_URL` 全部改成 `https://www.shiyuweb.cn`
3. 把 Nginx 配置换成 `deploy/nginx/shiyuweb-single.conf`，安装 certbot 签证书
4. `dc up -d` 重启

完整步骤见《阶段7-上线部署.md》第 6–9 节。