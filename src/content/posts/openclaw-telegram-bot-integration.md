---
title: "OpenClaw 对接 Telegram 机器人：从 BotFather 到可用会话"
published: 2026-02-25
updated: 2026-12-26
description: "从 BotFather 秘钥创建、网关通道绑定、群组隐私权限到配对白名单审批，全流程打通 Telegram 机器人"
tags: ["AI", "OpenClaw", "Telegram", "机器人"]
category: "AI"
---

Telegram 是为 OpenClaw 接入即时通讯通道中最轻量、上手最快的方式之一。
但在实际配置中，很多开发者经常卡在“机器人拉入群聊后毫无反应”或“陌生人无限制调用网关”等权限问题上。本文专注于构建一条具备安全白名单的生产级可用链路。

## 1. 准备 Telegram Bot 与获取 Token

1. 在 Telegram 中找到 `@BotFather`
2. 创建 bot 并拿到 Bot Token
3. 把 bot 拉进目标群（如果你要测试群消息）

## 2. 在 OpenClaw 中完成配置

最省心的方式是走官方 onboarding：

```bash
openclaw onboard
```

在向导里选择 Telegram，并填入 token/渠道配置。

如果你已经有现成环境，也可以通过 `openclaw configure` 调整渠道配置后重启网关。

## 3. 验证是否接入成功

```bash
openclaw channels status --probe
openclaw logs --follow
```

再用 CLI 发一条测试消息（官方示例）：

```bash
openclaw message send --channel telegram --target 123456789 --message "hi"
```

也支持用户名目标：

```bash
openclaw message send --channel telegram --target @name --message "hi"
```

## 4. 群消息不触发的典型原因

上一节的主动发送只覆盖出站。要确认接收方向，在允许的测试账号中先私聊机器人，再到测试群里 @ 同一个机器人。记录两次消息的时间和网关是否收到事件。若私聊能收到，只有群消息缺失，就可以把排查范围缩到群组设置，避免重新配置整个渠道。

官方文档给出的高频问题是：

- 配置期望 bot 读取非 @mention 群消息
- 但 BotFather 隐私模式未关闭

处理方法：

1. 在 BotFather 执行 `/setprivacy`，关闭隐私
2. 把 bot 移出群再重新拉入
3. 再跑一次 `openclaw channels status --probe`

## 5. 安全建议

1. token 不要写进公开仓库。
2. 默认启用配对/白名单策略，避免陌生人直接驱动你的助手。
3. 先在私聊跑通，再扩到群。

## 6. 配对与审批（强烈建议开启）

如果你开启了配对（pairing），新用户首次发起会话需要审批。
常用命令：

```bash
openclaw pairings list --status pending
openclaw pairings approve <pairing-id>
```

这样可以显著降低陌生人触发高权限动作的风险。

## 总结

Telegram 渠道的核心是：
配置正确 + 群权限正确 + 状态探测通过。

只要这三步到位，后续做命令、投票、自动化动作会顺很多。

## 参考链接

- Telegram 渠道文档：https://docs.openclaw.ai/channels/telegram
- Channels 总览：https://docs.openclaw.ai/channels
- Pairing 机制：https://docs.openclaw.ai/channels/pairing

## 延伸阅读

- [OpenClaw 跨平台安装实战](/posts/openclaw-install-windows-linux-macos/)
- [OpenClaw 对接 Discord 机器人](/posts/openclaw-discord-bot-integration/)
- [OpenClaw 对接飞书机器人](/posts/openclaw-feishu-bot-integration/)
