---
title: "Astro 静态站图片 404 排查：从引用路径到浏览器回归的完整流程"
published: 2026-04-18
updated: 2026-12-26
description: "用本站 Git 教程的一张截图复现路径错误，再检查构建目录里的 23 张站内图片。附可直接执行的缺图测试。"
tags: ["Astro", "静态网站", "前端排错", "GitHub Pages", "运维"]
category: "Astro"
---

旧版文章结尾的检查脚本有个问题。定义了 `missingFiles` 之后，下一条执行语句就打印“核验完成”。即使整张图从来没有上传，脚本也会成功。要判断检查有没有用，最简单的办法是先让它遇到一张肯定找不到的图片。

这次选用[同步 Fork 的教程](/posts/git-sync-fork-upstream-guide/)中“新建工作流”这张截图。它在仓库和浏览器里有三个不同的地址。

| 在哪里看 | 实际路径 |
| --- | --- |
| 仓库 | `public/images/posts/git-sync-fork-upstream-guide/01-create-workflow.png` |
| 构建目录 | `dist/images/posts/git-sync-fork-upstream-guide/01-create-workflow.png` |
| 浏览器 | [打开这张图](/images/posts/git-sync-fork-upstream-guide/01-create-workflow.png) |

## 为什么截图明明在仓库里，浏览器还是找不到

本站部署在域名根目录。Markdown 里写 `/images/posts/…` 时，浏览器从域名根目录开始找。去掉第一个斜杠写成 `images/posts/…` 后，它会从**文章所在目录**开始找。两者在首页可能恰好指向同一张图，在文章页却差了两级目录。

打开这篇文章的控制台就能比较结果。下面只计算地址，不发请求。

```js
const page = "https://czy13724.github.io/posts/git-sync-fork-upstream-guide/";
const image = "images/posts/git-sync-fork-upstream-guide/01-create-workflow.png";
console.log(new URL(image, page).pathname);
console.log(new URL("/" + image, page).pathname);
```

第一条结果以 `/posts/git-sync-fork-upstream-guide/images/` 开头。把它拼到 `dist` 后面就能看出，构建时根本没有生成这个目录。

还有一类图来自 `src/assets/`。Astro 可以处理导入的图片并为输出文件生成新名字。遇到这种图，应当查看构建后的 HTML，直接拿标签里的地址核对。用原始文件名在 `dist` 搜索可能找不到。两种存放方式的区别见 [Astro 图片文档](https://docs.astro.build/en/guides/images/)。

## 一次能失败的检查

在项目根目录执行 `pnpm build`，再运行下面这段命令。示例用到项目已有的 `node-html-parser`，按每个 HTML 页面的公开地址解析 `img[src]`。这样既能区分相对路径和根路径，也会去掉查询参数。

```bash
node --input-type=module <<'JS'
import { readdirSync, readFileSync, statSync } from "node:fs";
import { parse } from "node-html-parser";

const origin = "https://czy13724.github.io";
const images = new Set();
for (const file of readdirSync("dist", { recursive: true })) {
  if (!file.endsWith(".html")) continue;
  const page = new URL("/" + file.replace(/index\.html$/, ""), origin);
  const html = parse(readFileSync("dist/" + file, "utf8"));
  for (const img of html.querySelectorAll("img[src]")) {
    const url = new URL(img.getAttribute("src"), page);
    if (url.origin !== origin) continue;
    const path = decodeURIComponent(url.pathname);
    images.add(path);
    if (!statSync("dist" + path, { throwIfNoEntry: false })?.isFile()) {
      console.error(file, "缺图", path);
      process.exitCode = 1;
    }
  }
}
console.log("站内图片去重后", images.size);
JS
```

2026 年 12 月 26 日，本站这次构建共找到 **23 个不同的站内图片路径**。同一张头像被几十页引用也只计一次。这个数字会随文章和主题变化，不应把 23 写成测试通过的条件。

可以在上面的 `const html = parse(...)` 后临时插入以下一行，再运行一次。它只改内存中的节点，原图和构建目录都不会被改动。

```js
if (file === "posts/git-sync-fork-upstream-guide/index.html") html.querySelector('img[src$="01-create-workflow.png"]').setAttribute("src", "/images/missing-test.png");
```

这时应该看到 `posts/git-sync-fork-upstream-guide/index.html 缺图 /images/missing-test.png`，退出码为 `1`。图片总数可能完全不变，因为只是把一个路径换成了另一个路径。这正是逐个检查文件的意义。

## 本地通过后，线上还要看什么

如果只有一张图打不开，先用浏览器网络面板确认请求的完整路径、大小写与响应类型。有些站点会用首页 HTML 兜底，请求虽然返回 200，图片解码仍会失败。

如果连 `_astro/` 下的样式和脚本也一起消失，就要核实发布内容。本站把 `dist` 的内容发布到 `gh-pages` 分支，检查时直接看分支根目录有没有 `_astro/` 和 `.nojekyll`，不要只看源码分支。

这个脚本只覆盖 HTML 中已有的 `img[src]`。对响应式图片、CSS 背景和脚本插入的图片，还需要在手机和桌面视口分别测试，查看浏览器实际选中的 `currentSrc`。更多交互检查见[本地生产预览清单](/posts/astro-local-preview-regression-checklist/)。
