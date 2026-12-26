---
title: "Git 实战：三种方法让你的 Fork 仓库与上游保持同步"
published: 2023-12-06
updated: 2026-12-26
description: "从点击按钮到自动化脚本：全方位掌握 Git Upstream 同步技巧"
tags: ["Git", "GitHub", "教程", "自动化"]
category: "Git"
---

同步 Fork 之前，先区分三个位置。`origin` 是自己的远程仓库，`upstream` 是原作者的仓库，`HEAD` 是本地当前提交。网页上同步成功后，本地分支可能还停在昨天的版本。

## 方法一：在 GitHub 网页更新远程 Fork

1. 打开自己的 Fork，切换到要同步的分支。
2. 在文件列表上方展开 **Sync fork**，核对即将合入的提交。
3. 点击 **Update branch**。遇到冲突时按页面提示创建拉取请求，或在本地处理。

按钮位置与界面截图见 [GitHub 同步分支说明](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/syncing-a-fork)。之后在本地对应分支执行 `git pull --ff-only origin main`，将网页上的更新带回本机。下文假设默认分支名为 `main`，请按仓库实际名称替换。

## 方法二：Git 命令行同步 (最专业)

如果你是开发者，建议掌握命令行（CLI）方式，因为这能让你完全控制合并过程，方便处理代码冲突。

### 1. 配置上游仓库
首先，我们需要告诉本地 git，"上游"在哪里。

```bash
# 查看当前远程仓库
git remote -v
# 输出通常只有 origin (你的仓库)

# 添加上游仓库 (请将 URL 替换为原作者的仓库地址)
git remote add upstream https://github.com/ORIGINAL_OWNER/ORIGINAL_REPO.git

# 再次查看，应该能看到 upstream
git remote -v
```

### 2. 先看两边各有多少新提交

确认工作区没有未保存的改动。若已经通过网页同步，先按方法一更新本地分支。

```bash
git switch main
git fetch upstream
git rev-list --left-right --count HEAD...upstream/main
```

左边是本地独有的提交数，右边是上游独有的提交数。用一个临时 Git 仓库，让两个分支从同一提交出发，分别增加空提交，可以得到下面三种结果。

| 实验步骤 | 左、右计数 | 怎样处理 |
| --- | --- | --- |
| 只有上游增加一次提交 | `0 1` | 可以快进 |
| 本地快进到上游的提交 | `0 0` | 两边已同步 |
| 从原起点另建分支并增加一次本地提交，上游仍保留自己的提交 | `1 1` | 已分叉，实验中快进合并返回退出码 128 |

确认可以快进时再执行：

```bash
git merge --ff-only upstream/main
git push origin main
```

如果已经分叉，先用 `git log --oneline --left-right HEAD...upstream/main` 看清两边的提交，再决定如何[处理合并冲突](/posts/git-conflict-resolution-playbook/)。不要用强制推送消除计数差异。

## 方法三：GitHub Actions 定时自动同步 (最省心)

只有专门跟踪上游、无需自动解决分叉的分支适合这种做法。在 Fork 的默认分支创建 `.github/workflows/sync.yml`，把下方的 `ORIGINAL_OWNER/ORIGINAL_REPO` 改成公开上游仓库。本例假设已从上游 `main` 的某个提交创建并推送了独立的 `mirror` 分支，工作流文件保存在 Fork 的默认分支里。

```yaml
name: Upstream Sync
on:
  workflow_dispatch:
  schedule:
    - cron: "0 0 * * *"

permissions:
  contents: write

jobs:
  sync:
    if: github.event.repository.fork
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          ref: mirror
          fetch-depth: 0
      - name: Fast-forward mirror
        run: |
          git fetch https://github.com/ORIGINAL_OWNER/ORIGINAL_REPO.git refs/heads/main
          git merge --ff-only FETCH_HEAD
          git push origin HEAD:mirror
```

**工作流放在哪个分支很重要。** 如果只在 Fork 的 `main` 上新增了这个文件，`main` 就比上游多一个提交。上游再更新时，正好会出现上表第三种情况。因此上面的 `ref` 和推送目标用 `mirror`，只从上游的 `refs/heads/main` 抓取。

在 Actions 页启用工作流后，先手动运行 **Upstream Sync**，比较运行前后的目标分支提交。分叉、分支保护或写入权限不足都可能让任务停止，检查失败步骤后再决定是否需要人工合并。本文的计数实验只在本地完成，定时工作流是配置示例。

## 免责声明

<div class="well">
    <ul>
        <li>本文提供的自动化脚本仅用于合规的开源项目同步。</li>
        <li>请勿用于恶意克隆或违反 GitHub 服务条款的行为。</li>
        <li>不要在跟踪分支上直接开发，分叉后快进同步会停止。</li>
    </ul>
</div>
