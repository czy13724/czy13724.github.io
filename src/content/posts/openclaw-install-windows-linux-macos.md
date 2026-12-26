---
title: "OpenClaw 跨平台安装实战：Windows / Linux / macOS 一次讲清"
published: 2026-02-24
updated: 2026-12-26
description: "按官方推荐路径完成安装、网关启动与基础健康检查，避免第一步就卡住"
tags: ["AI", "OpenClaw", "安装", "教程"]
category: "AI"
---

如果你想长期用 OpenClaw，第一步不是“先接一堆渠道”，而是把网关基础跑稳。
本文按[安装文档](https://docs.openclaw.ai/install)梳理不同平台的安装入口。先确认命令行版本和网关状态，再单独测试消息渠道，避免把安装问题和平台配置混在一起。

## 1. 安装前准备与系统基线

在安装网关之前，请先确认底层运行时与系统依赖：

- **Node.js**：手动安装前用 `node --version` 核对版本。本次修订时，官方列出的要求为 24.x 分支至少 24.16.0，或 26.1.0 及以上版本。使用旧版 OpenClaw 时请查对应版本的说明。
- **操作系统**：macOS (Apple Silicon / Intel)、Linux (Ubuntu 22.04+/Debian 12+)、Windows (强烈建议基于 WSL2 环境运行)

安装器会自动检测 Node 环境与全局 CLI 权限。

## 2. macOS / Linux / WSL2 安装

```bash
curl -fsSL https://openclaw.ai/install.sh | bash
```

如果你跳过了 onboarding，可手动执行：

```bash
openclaw onboard --install-daemon
```

## 3. Windows 安装（PowerShell）

官方中文文档给出的 PowerShell 安装方式：

```powershell
iwr -useb https://openclaw.ai/install.ps1 | iex
```

注意：官方也建议在 Windows 上优先使用 WSL2 运行 Gateway，稳定性通常更好。

## 4. 安装后第一轮校验

建议依次检查：

```bash
openclaw gateway status
openclaw channels status --probe
openclaw logs --follow
```

如果你只想先验证基础链路，可先不接任何外部渠道，只看网关状态和日志是否正常。

## 5. 常见问题与修复

## 5.1 `openclaw: command not found`

多见于 PATH 没包含 npm 全局安装路径。

快速诊断：

```bash
node -v
npm -v
npm prefix -g
```

macOS/Linux 常见修复：

```bash
export PATH="$(npm prefix -g)/bin:$PATH"
```

## 5.2 Linux 网关“退出后就停了”

Linux/WSL2 常见是 systemd user service 在登出后停止。

可按官方建议启用 lingering：

```bash
sudo loginctl enable-linger $USER
```

## 5.3 一上来就公网暴露端口

默认网关是本地回环地址，保持这个默认更安全。
如果要远程访问，建议优先用 SSH 隧道或内网组网工具，而不是直接裸露公网端口。

## 6. 下一步建议

安装完成后，不要同时接多个渠道。
推荐顺序：

1. 先接 Telegram（通常最容易）
2. 再接 Discord
3. 最后再接插件渠道（如飞书）

这样排错成本最低。

## 7. 是否需要迁到云端

如果只在本机主动使用，先测试关闭终端和重启系统后的网关状态。需要全天接收消息时，再比较常驻成本、数据卷和恢复方式。各平台的取舍见文末部署指南。

## 总结

OpenClaw 的安装不复杂，难点在于“系统差异 + 运行方式 + 安全边界”。
把网关和日志先跑稳，再做渠道接入，你后面的效率会高很多。

## 参考链接

- 安装（中文）：https://docs.openclaw.ai/zh-CN/install
- 安装（英文）：https://docs.openclaw.ai/install
- 平台说明（中文）：https://docs.openclaw.ai/zh-CN/platforms

## 延伸阅读

- [OpenClaw 部署平台选择指南](/posts/openclaw-deploy-platforms-comparison/)
- [OpenClaw 对接 Telegram 机器人](/posts/openclaw-telegram-bot-integration/)
- [OpenClaw 对接 Discord 机器人](/posts/openclaw-discord-bot-integration/)
- [OpenClaw 对接飞书机器人](/posts/openclaw-feishu-bot-integration/)
