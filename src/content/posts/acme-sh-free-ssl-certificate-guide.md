---
title: "acme.sh 证书申请指南：免费、自动续期的泛域名 SSL/TLS 证书"
published: 2023-12-24
updated: 2026-12-26
description: "从零开始：通过 Cloudflare API 实现全自动化 HTTPS 配置"
tags: ["Linux", "SSL证书", "运维", "教程"]
category: "Linux"
---

本文以 Cloudflare 托管的示例域名为例，分别检查 DNS 验证、证书安装和续期后的服务重载。颁发成功只说明申请完成，还要核对浏览器实际收到的证书。

## 什么是 acme.sh？

[acme.sh](https://github.com/acmesh-official/acme.sh) 是一个纯 Shell 编写的 ACME 协议客户端。与官方的 Certbot 相比，它有以下显著优势：
*   **轻量级**：使用 Shell 编写，不需要安装 Python，运行前请核对项目列出的系统依赖。
*   **兼容性**：支持几乎所有 Linux 发行版。
*   **功能全**：自动处理 cron 任务，支持自动注入证书到 Nginx/Apache，支持 Docker 部署。
*   **DNS 支持**：内置了 100+ 种 DNS 服务商的 API 支持。

---

## 第一步：安装 acme.sh

参考 [acme.sh 安装文档](https://github.com/acmesh-official/acme.sh#1-how-to-install)，以负责续期的用户安装。请先核对脚本来源和内容。

```bash
# 替换为你的真实邮箱，用于接收证书过期提醒
curl https://get.acme.sh | sh -s email=my@example.com
```

安装完成后，脚本会自动完成以下操作：
1.  将 acme.sh 安装到 `~/.acme.sh/` 目录。
2.  创建 `alias acme.sh=~/.acme.sh/acme.sh` 别名。
3.  自动创建每日 Cron Job 以检查证书是否需要更新。

### 使命令生效
安装后，你需要刷新一下 Shell 环境：

```bash
source ~/.bashrc
```

---

## 第二步：切换默认 CA（推荐）

acme.sh 默认使用 ZeroSSL 作为证书颁发机构。如果你更习惯使用 **Let's Encrypt**，可以随时切换：

```bash
acme.sh --set-default-ca --server letsencrypt
```

---

## 第三步：申请证书（推荐 DNS 方式）

acme.sh 支持 HTTP 验证和 DNS 验证。**强烈推荐使用 DNS 验证**，因为：
1.  支持**泛域名**证书（如 `*.example.com`）。
2.  不需要依赖 Web 服务器，不需要公网 IP（内网服务器也能用）。
3.  手动 DNS 验证需要在续期时再次更新 TXT 记录。

### 准备：获取 DNS API 凭证

我们以 **Cloudflare** 为例。为了安全起见，我们不再使用 Global API Key，而是使用权限受限的 **API Token**。

1.  登录 Cloudflare 控制台 -> **My Profile** -> **API Tokens**。
2.  点击 **Create Token**。
3.  选择 **Edit zone DNS** 模板。
4.  **Zone Resources** 选择 仅包含需要申请证书的目标区域。
5.  生成并复制你的 `Token`。
6.  同时在控制台首页右侧找到你的 `Account ID`。

### 执行申请

以下为占位示例。避免将真实令牌写入可共享的脚本或终端历史。

```bash
export CF_Token="你的_API_Token"
export CF_Account_ID="你的_Account_ID"

# 申请泛域名证书（根域名和下一层子域名，例如 www.example.com）
# --keylength ec-256 表示申请更现代、更快速的 ECC 证书
acme.sh --issue --dns dns_cf -d example.com -d '*.example.com' --keylength ec-256
```

> **续期凭证**　[Cloudflare 插件](https://github.com/acmesh-official/acme.sh/blob/master/dnsapi/dns_cf.sh)会调用[账户配置保存函数](https://github.com/acmesh-official/acme.sh/blob/master/acme.sh)以便续期。请把 `~/.acme.sh/account.conf` 当作含有敏感信息的文件保管，限制读取权限，不要上传到代码仓库、截图或日志。不能假设令牌已加密。

---

## 第四步：安装证书到 Web 服务器

**千万不要**直接在 Nginx/Apache 配置文件中指向 `~/.acme.sh/` 目录下的文件。该目录结构随时可能变动。

你应该使用 `--install-cert` 命令将证书复制到指定位置，并告知脚本重载 Web 服务。

### Nginx 示例

假设你的 Nginx 证书目录在 `/etc/nginx/ssl`：

```bash
mkdir -p /etc/nginx/ssl

acme.sh --install-cert -d example.com --ecc \
--key-file       /etc/nginx/ssl/server.key  \
--fullchain-file /etc/nginx/ssl/fullchain.cer \
--reloadcmd     "systemctl force-reload nginx"
```

### Nginx 配置参考

在你的 Nginx 配置文件中（如 `/etc/nginx/conf.d/example.com.conf`），确保路径与上面一致：

```nginx
server {
    listen 443 ssl http2;
    server_name example.com;

    # 证书路径配置
    ssl_certificate     /etc/nginx/ssl/fullchain.cer;
    ssl_certificate_key /etc/nginx/ssl/server.key;

    # ... 其他配置
}
```

---

## 进阶：如何更新证书？

### 续期和上线要分别确认

默认安装会创建每日检查任务。运行检查并不表示每次都会签发新证书。按 [acme.sh 的安装与续期说明](https://github.com/acmesh-official/acme.sh) 核对下面三个结果。

| 观察到的现象 | 接下来查什么 |
| --- | --- |
| 检查任务没有运行记录 | 负责安装的用户是否有定时任务，机器是否在计划时间在线 |
| 申请成功，部署目录的证书仍是旧的 | 核对安装步骤中指定的目标路径与域名 |
| 部署目录已更新，浏览器看到的仍是旧证书 | 检查重载命令的执行结果，并确认浏览器连接的是源站还是 CDN |

### 脚本本身的更新
建议开启 acme.sh 脚本的自动升级功能，以保持与最新的 ACME 协议兼容：

```bash
acme.sh --upgrade --auto-upgrade
```

---

## 常见问题排查

1.  **Unknown error (DNS 验证失败)**
    *   检查 API Token 权限是否正确（是否包含 **Zone.DNS** 的 **Edit** 权限）。
    *   检查 DNS 服务器是否生效，有时生效有延迟，可以加 `--dnssleep 60` 参数让脚本多等一会儿。

2.  **Web 验证失败**
    *   确保 80 端口开放且没有被防火墙拦截。
    *   如果你只是临时验证，没有 Nginx，可以使用 `--standalone` 模式（需临时停止占用 80 端口的服务）。

---

## 免责声明

<div class="well">
    <p>本项目提供的教程仅用于教育和测试目的。</p>
    <ul>
        <li>在使用脚本修改生产环境配置前，建议先备份相关配置文件。</li>
        <li>Token 和 Key 等敏感信息请妥善保管，切勿泄露。</li>
        <li>因使用不当导致的服务中断或数据丢失，作者不承担责任。</li>
    </ul>
</div>