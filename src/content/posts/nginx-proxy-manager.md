---
title: "Docker 部署 Nginx Proxy Manager: 小白也能搞定反向代理"
published: 2025-02-20
updated: 2026-12-26
description: "告别繁琐的 Nginx 配置文件，用可视化面板轻松管理 SSL 证书与域名转发"
tags: ["Docker", "Nginx", "Server", "教程"]
category: "Docker"
---

如果你自己搭建过 Home Lab 或者 VPS 服务，一定遇到过这个问题：
我有多个服务（Portainer, Halo, Alist），它们运行在不同的端口（9000, 8090, 5244），但我只想用一个域名（如 `demo.com`）的不同子域名来访问它们，而且都要加上 HTTPS 小绿锁。

手写 Nginx 配置文件 (`nginx.conf`) 不仅容易出错，而且申请和续期 SSL 证书也非常麻烦。

今天推荐的神器 **Nginx Proxy Manager (NPM)**，能让你在图形化界面中几分钟搞定这一切。

## 1. 为什么选择 Nginx Proxy Manager?

*   **可视化 UI**：所有配置都在网页上点点点。
*   **自动 SSL**：内置 Let's Encrypt 支持，一键申请并自动续期证书。
*   **Docker 部署**：不污染宿主机环境，随时可以迁移。

### 架构示意图

```text
User (Browser)
      │
      ▼
[ Nginx Proxy Manager (Port 80/443) ] ────► [ Automatic SSL Management ]
      │
      ├───► demo.com      ────► [ Portainer (Port 9000) ]
      ├───► blog.demo.com ────► [ Halo Blog (Port 8090) ]
      └───► pan.demo.com  ────► [ Alist (Port 5244) ]
```

## 2. Docker Compose 部署

首先，确保你的服务器已经安装了 Docker 和 Docker Compose。
创建一个文件夹并新建 `docker-compose.yml`：

```yaml
version: '3'
services:
  app:
    image: 'jc21/nginx-proxy-manager:latest'
    restart: unless-stopped
    ports:
      - '80:80'      # HTTP 流量
      - '81:81'      # 管理面板入口
      - '443:443'    # HTTPS 流量
    volumes:
      - ./data:/data
      - ./letsencrypt:/etc/letsencrypt
```

启动服务：
```bash
docker-compose up -d
```

## 3. 初始化配置

按[官方安装说明](https://nginxproxymanager.com/setup/)在受信任的管理环境完成初始化。请确认管理端口仅向管理人员开放，使用当前版本的初始设置流程。

## 4. 实战：转发同一 Docker 网络中的服务

以下示例假设代理和上游已经加入同一个自定义 Docker 网络，上游的服务名为 `blog`，并在容器内的 8080 端口提供 HTTP。两个独立 Compose 项目默认未必共享网络，请先核对[官方的 Docker 网络示例](https://nginxproxymanager.com/advanced-config/)。

1.  **添加 Proxy Host**：点击 Dashboard 的 "Proxy Hosts" -> "Add Proxy Host"。
2.  **Details 选项卡**：
    *   Domain Names: `blog.example.com`（替换为自己的域名）
    *   Scheme: `http`
    *   Forward Hostname / IP: `blog`
    *   Forward Port: `8080`
    *   勾选 `Block Common Exploits` (基础防护)。
3.  **SSL 选项卡**：
    *   SSL Certificate: 选择 "Request a new SSL Certificate"。
    *   勾选 `Force SSL` (强制 HTTPS)。
    *   填写 Email 并同意协议。
4.  **保存**：点击 Save。等待几秒钟，NPM 会自动验证域名并申请证书。

保存后确认域名的证书与页面内容，避免把代理管理页当成博客首页。

## 常见坑点与排查

1.  **SSL 申请失败 (Internal Error)**
    *   **检查端口**: 必须确保你服务器防火墙的 **80** 和 **443** 端口是对外开放的。
    *   **DNS 解析**: 确保你的域名已经正确解析到了服务器 IP，且生效（可以用 `ping` 检查）。
    *   **Email 未填**: 在申请证书时，Email 字段虽然可选，但建议填写，否则 Let's Encrypt 可能会拒绝请求。

2.  **502 Bad Gateway**
    *   **IP 填写错误**: 在 Forward Hostname 中，千万**不要填 `127.0.0.1`**（除非 NPM 网络模式为 host）。
    *   **上游地址**　核对两个容器是否共享网络，服务名能否解析，端口是否为上游容器的监听端口。宿主机网桥的地址会因环境而异。

3.  **上传文件限制**
    *   默认 Nginx 配置限制了上传大小。如果遇到上传大文件失败，需要在 NPM 的 Proxy Host 配置 -> **Advanced** 中添加：
        ```nginx
        client_max_body_size 0;
        ```

## 5. 总结

Nginx Proxy Manager 极大降低了反向代理的门槛。对于个人开发者和家庭实验室用户来说，它兼顾了易用性和功能性，是必备的基础设施之一。
