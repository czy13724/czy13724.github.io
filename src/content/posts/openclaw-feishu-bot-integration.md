---
title: "OpenClaw 对接飞书机器人：配置与上线注意事项（含插件模式说明）"
published: 2026-02-27
updated: 2026-12-26
description: "按现有应用和新建机器人两种情况选择接入方式，再用私聊、群聊和日志分段定位问题。"
tags: ["AI", "OpenClaw", "飞书", "插件"]
category: "AI"
---

机器人出现在群成员列表里，却没有回复消息，该从哪里查起？先把接入过程拆成三个可观察的结果。网关能识别飞书渠道，飞书能把事件交给网关，最后才是机器人能把回复送回会话。

以下按 [OpenClaw 飞书接入文档](https://docs.openclaw.ai/channels/feishu/setup) 整理。表格是联调步骤，实际结果需要在自己的测试租户里核对。

## 1. 先选应用，再运行向导

| 你的情况 | 向导里怎么选 | 先核对什么 |
| --- | --- | --- |
| 团队已有应用 | 手动接入 | 在[飞书开放平台](https://open.feishu.cn/)核对应用名称和所属企业，避免选到同名测试应用 |
| 新建个人测试机器人 | 扫码创建 | 用准备接收消息的账号扫码，先用这个账号私聊测试 |
| 使用国际版 Lark | 选择 Lark 服务区域 | 应用与账号属于同一个服务区域 |

```bash
openclaw --version
openclaw channels login --channel feishu
```

当前向导在缺少 `@openclaw/feishu` 时会安装插件。若旧版 CLI 不识别该子命令，先对照已安装版本的帮助和[飞书渠道说明](https://docs.openclaw.ai/channels/feishu)，核对核心与插件版本。单凭渠道未就绪，不能判断插件缺失。

手动接入时只在本机向导里填写 App ID 和 App Secret。分享排错记录时保留时间、操作和错误类型即可。

## 2. 分开验证网关和消息收发

```bash
openclaw gateway status
openclaw channels status --probe
openclaw logs --follow
```

先让测试账号私聊机器人，发送一条容易辨认的文本，例如 `check-dm-01`。记录时间，再到测试群里 @ 机器人并发送 `check-group-02`。两条消息分开测，能把群聊设置和基础接入问题区分开。

| 观察到的结果 | 下一步只查这一段 |
| --- | --- |
| 网关离线 | 先恢复网关，暂缓调整飞书应用 |
| 渠道就绪，私聊时却没有对应的入站记录 | 对照应用版本与可用范围，核对消息接收事件和连接方式 |
| 私聊正常，群里不响应 | 检查机器人是否已加入该群、群策略是否允许，以及是否需要 @ |
| 有入站记录，回复发送失败 | 对照同一时刻的发送错误，检查应用的发消息权限 |

## 3. 验收时留一份能复查的记录

每次只改变一个设置，重复同一条测试。记录 CLI 版本、应用所在环境、会话类型、消息时间、入站结果和回复结果。完成私聊和群聊测试后，在测试环境重启网关再测一次，确认配置能保留。需要进一步排查时可对照[官方渠道故障说明](https://docs.openclaw.ai/channels/troubleshooting)。

## 延伸阅读

- [OpenClaw 跨平台安装实战](/posts/openclaw-install-windows-linux-macos/)
- [OpenClaw 对接 Telegram 机器人](/posts/openclaw-telegram-bot-integration/)
- [OpenClaw 对接 Discord 机器人](/posts/openclaw-discord-bot-integration/)
