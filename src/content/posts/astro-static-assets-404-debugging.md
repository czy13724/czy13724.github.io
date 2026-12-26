---
title: "Astro 静态站图片 404 排查：从引用路径到浏览器回归的完整流程"
published: 2026-04-18
updated: 2026-12-26
description: "用本站头像复现相对路径错误，检查构建目录中的站内图片，再用缺图反例验证脚本确实会报错。"
tags: ["Astro", "静态网站", "前端排错", "GitHub Pages", "运维"]
category: "Astro"
---

旧版文章结尾的检查脚本有个问题。定义了 `missingFiles` 之后，下一条执行语句就打印“核验完成”。即使整张图从来没有上传，脚本也会成功。要判断检查有没有用，最简单的办法是先让它遇到一张肯定找不到的图片。

这次选用页面上的站点头像。它由 `src/config/profileConfig.ts` 引用，在仓库和浏览器里有三个不同的地址。

| 在哪里看 | 实际路径 |
| --- | --- |
| 仓库 | `public/img/header_ic.jpg` |
| 构建目录 | `dist/img/header_ic.jpg` |
| 浏览器 | [打开站点头像](/img/header_ic.jpg) |

## 为什么图片明明在仓库里，浏览器还是找不到

本站部署在域名根目录。浏览器会从域名根目录开始找 `/img/header_ic.jpg`。去掉第一个斜杠后，它会从**当前页面所在目录**开始找。同一个写法在首页可能碰巧能用，在文章页却差了两级目录。

在控制台里比较下面两个地址。代码只计算路径，不发送请求。

```js
const page = "https://czy13724.github.io/posts/astro-static-assets-404-debugging/";
const image = "img/header_ic.jpg";
console.log(new URL(image, page).pathname);
console.log(new URL("/" + image, page).pathname);
```

第一条输出 `/posts/astro-static-assets-404-debugging/img/header_ic.jpg`，在 `dist` 里没有对应文件。第二条输出 `/img/header_ic.jpg`，能与上表对应。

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

本站这次构建共找到 **13 个不同的站内图片路径**。同一张头像被几十页引用也只计一次。数量会随文章和主题变化，不能用固定张数判断构建是否通过。

可以在上面的 `const html = parse(...)` 后临时插入以下一行，再运行一次。它只改内存中的节点，原图和构建目录都不会被改动。

```js
if (file === "posts/astro-static-assets-404-debugging/index.html") html.querySelector('img[src="/img/header_ic.jpg"]').setAttribute("src", "/img/missing-test.jpg");
```

这时应该看到 `posts/astro-static-assets-404-debugging/index.html 缺图 /img/missing-test.jpg`，退出码为 `1`。其他页面仍在引用原头像，所以这次统计会多出一个路径。即使图片总数增加，页面也可能缺图。

## 本地通过后，线上还要看什么

如果只有一张图打不开，先用浏览器网络面板确认请求的完整路径、大小写与响应类型。有些站点会用首页 HTML 兜底，请求虽然返回 200，图片解码仍会失败。

如果连 `_astro/` 下的样式和脚本也一起消失，就要核实发布内容。本站把 `dist` 的内容发布到 `gh-pages` 分支，检查时直接看分支根目录有没有 `_astro/` 和 `.nojekyll`，不要只看源码分支。

这个脚本只覆盖 HTML 中已有的 `img[src]`。对响应式图片、CSS 背景和脚本插入的图片，还需要在手机和桌面视口分别测试，查看浏览器实际选中的 `currentSrc`。更多交互检查见[本地生产预览清单](/posts/astro-local-preview-regression-checklist/)。
