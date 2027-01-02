---
title: "Astro 静态站上线前自动化验收与 CI 流水线：拦截死链、构建回归与合规漏洞"
published: 2026-11-23
updated: 2027-01-02
description: "两张已关闭的页面让旧检查报错，一个真正失效的文章链接却能通过。用本站构建目录演示如何分开检查页面、链接、图片与广告入口。"
tags: ["Astro", "CI/CD", "自动化验收", "静态网站"]
category: "Astro"
---

旧版示例会在本站的正常构建上报错。它先把设备页和友链页列进“禁止投放广告”的清单，再要求清单里的文件必须存在。本站恰好关闭了这两页，构建完成后会清理它们的输出目录。

另一处问题更隐蔽。原脚本只找形如 `/2024/08/20/…` 的旧链接。如果把文章路径错写成 `/posts/non-existent/`，正则根本匹配不到。这样一来，主动下线的页面会被报错，读者真正点不开的链接却被放过了。

## 先把要检查的对象分开

| 对象 | 本站的判断方式 | 出现异常时先看哪里 |
| --- | --- | --- |
| 首页、归档、隐私页、404 | 构建后必须存在，404 还应有 `noindex` | 页面路由与实际输出文件名 |
| 关闭的设备页、友链页 | 不要求生成占位文件 | 功能开关和站点地图 |
| 正文里的跨文章链接 | 从链接计算目标文件，逐个检查 | 文章路径及迁移后的旧地址 |
| 站内图片 | 根据当前页解析 `img[src]` | 引用位置与构建目录 |
| 广告 | 对比所有页面的加载入口和允许列表 | 布局、域名条件和浏览器实际请求 |

检查时还有一个容易忽略的文件。`public/pio/live2d-host.html` 是主题自带的独立组件，不使用博客布局。本站这次构建的 63 份 HTML 中，只有 62 份属于博客页面。给所有 HTML 强制套同一套页头规则会多报一个错误。

## 从文章链接还原目标文件

以这篇文章链接到[图片 404 排查](/posts/astro-static-assets-404-debugging/)为例。文章中的链接可能带有锚点，文件系统里不会有名叫 `#section` 的后缀。另一个容易出错的地方是目录形式的网址和磁盘里的 `index.html`。

在项目根目录完成构建后，可以单独运行下面的检查。它使用仓库现有的 `node-html-parser`，只处理正文中指向本站其他文章的链接。

```bash
node --input-type=module <<'JS'
import { existsSync, readFileSync } from "node:fs";
import { parse } from "node-html-parser";

const path = "/posts/astro-ci-prelaunch-verification-pipeline/";
const page = new URL(path, "https://czy13724.github.io");
const html = readFileSync("dist" + path + "index.html", "utf8");
const body = parse(html).querySelector(".markdown-content");
for (const a of body.querySelectorAll("a[href]")) {
  const url = new URL(a.getAttribute("href"), page);
  if (url.origin !== page.origin || !url.pathname.startsWith("/posts/")) continue;
  if (url.pathname === path) continue;
  const target = decodeURIComponent(url.pathname).replace(/\/$/, "");
  const file = "dist" + target + "/index.html";
  if (!existsSync(file)) throw new Error("找不到 " + file);
  console.log("找到", file);
}
JS
```

这里用 `.markdown-content` 限定了范围。主题还会生成目录、推荐文章和上一篇按钮，混在一起统计会把主题自动添加的导航也算成作者写的链接。采用自定义永久链接的项目，需要按自己的输出规则改写 `target` 到 `file` 的映射。

## 做一次反向测试

在 `const body = …` 后插入下面这一行，再跑上面的命令。修改只发生在解析后的 HTML 对象里。

```js
body.insertAdjacentHTML("beforeend", '<a href="/posts/non-existent/#part">失效链接</a>');
```

预期报错为 `找不到 dist/posts/non-existent/index.html`。如果它依然成功，先查选择器是否覆盖了正文，再查是否提前跳过了站内地址。删除这行测试代码后，正常文章应当通过。

## 在本地和 CI 里使用同一个入口

本站把整站检查放在 `scripts/verify-dist.mjs`，在项目根目录执行 `pnpm run verify` 会先构建、再验收。若流水线已完成构建，直接执行下面这一行即可，避免重复生成搜索索引。

```bash
node scripts/verify-dist.mjs
```

如果希望失败时停止发布，可以在现有 GitHub Actions 构建步骤之后、部署步骤之前插入这一步。

```yaml
- name: Verify generated pages
  run: node scripts/verify-dist.mjs
```

构建目录里只有一份 HTML，线上却可能有多个域名直接返回这份文件。发布后还要核对旧链接的首个响应、最终地址，以及从一篇文章切换到另一篇时的广告请求。具体方法见[三个入口的检查记录](/posts/static-site-technical-seo-crawlability-checklist/)。

检查范围也有明确边界。图片在磁盘上存在，仍可能在线上返回错误的内容类型。链接目标文件存在，也不能证明片段标识符指向的标题存在。发布前还要用[本地预览清单](/posts/astro-local-preview-regression-checklist/)走一遍读者实际使用的路径。
