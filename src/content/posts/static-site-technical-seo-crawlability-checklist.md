---
title: "静态站技术 SEO 与可抓取性核验手册：从状态码、规范链接到结构化数据"
published: 2026-11-25
updated: 2026-12-26
description: "以 Levi Blog 的两个域名为例，复现同一篇文章出现两个规范网址的原因，分别检查 HTML、站点地图、订阅源与浏览器请求。"
tags: ["SEO", "静态网站", "AdSense", "可抓取性"]
category: "内容运营"
---

同一份 HTML，中间一个字都不用改，就能给搜索引擎报出两个不同的网址。关键在于页面是从哪个域名打开的。

2026 年 12 月 26 日，本站抽查了这篇文章和[图片 404 排查](/posts/astro-static-assets-404-debugging/)。对每一篇，分别取两个域名下的 `.markdown-content` 文本，去掉首尾空白再逐字比较。两组文字都相同。下表记录的是**调整前**的响应，便于以后复查。

| 检查项 | czy13724.github.io | www.levifree.com |
| --- | --- | --- |
| 两篇文章的响应 | 均为 200 | 均为 200 |
| 浏览器解析后的 canonical 主机名 | czy13724.github.io | www.levifree.com |
| 站点地图中 47 篇文章的主机名 | czy13724.github.io | czy13724.github.io |
| 两篇文章的初始 HTML | 各含一个直接加载的广告脚本 | 各含一个直接加载的广告脚本 |

## 先看浏览器把链接解析成什么

当时页面里写的是 `href="/posts/static-site-technical-seo-crawlability-checklist/"`。用文本比较工具检查两份源码，这一行完全相同。但浏览器会把当前域名补到路径前面。可以在任一文章页的浏览器控制台运行下面几行。

```js
const canonical = document.querySelector('link[rel="canonical"]');
console.table({
  address: location.href,
  attribute: canonical.getAttribute("href"),
  resolved: canonical.href,
  og: document.querySelector('meta[property="og:url"]')?.content
});
```

`attribute` 显示写进 HTML 的值，`resolved` 显示解析后的完整地址。切换域名后再运行一次，如果两次的 `resolved` 不同，就要看两个域名究竟是独立出版，还是同一份文章的两个访问入口。

## 本站保留两个入口，只指定一个主地址

为了让读者仍能打开收藏的旧链接，本站保留两个域名的访问。文章、站点地图和订阅源统一使用 `https://czy13724.github.io/` 作为主地址。站内导航仍可使用根相对路径，这样从副站打开下一篇文章时，地址栏会继续保留副站域名。

Astro 项目在 `site` 中配置主地址后，布局可以直接用它拼出完整的规范网址。

```astro
<link rel="canonical" href={new URL(Astro.url.pathname, Astro.site).href} />
```

这样，即使从副站访问本页，或者来自带 `?ref=…` 的分享链接，规范网址也应当是 `https://czy13724.github.io/posts/static-site-technical-seo-crawlability-checklist/`。这个标签不会让浏览器跳转。[Google 搜索中心](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls?hl=zh-cn)说明了规范网址和站点地图各自的作用，最终收录哪个地址仍由搜索引擎决定。

## 别漏查站点地图和订阅源

只对比文章还不够。如果构建时分两次传入不同站点地址，或者代理把响应中的域名全部替换，页面与 XML 文件可能给出不同的地址。下面的脚本可以对构建后的文件做一次独立检查，在项目根目录运行即可。

```bash
python3 - <<'PY'
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

root = Path("dist")
origin = "https://czy13724.github.io"
for name, selector in [
    ("sitemap-0.xml", ".//{*}url/{*}loc"),
    ("rss.xml", ".//item/link"),
    ("atom.xml", ".//{*}entry/{*}link"),
]:
    nodes = ET.parse(root / name).findall(selector)
    urls = [node.get("href") or node.text for node in nodes]
    posts = {u for u in urls if urlsplit(u).path.startswith("/posts/")}
    if not posts or any(not u.startswith(origin + "/") for u in posts):
        raise SystemExit(f"{name} 文章地址异常")
    print(name, len(posts), "篇文章")
PY
```

这里有意区分了 RSS 的链接文本和 Atom 的 `href` 属性。本站这次构建三个文件各有 47 个不同的文章网址。若你的 Feed 只提供最近十篇，数量不同可以是预期行为，还要看链接指向哪里。

## 判断广告是否真的加载

旧版文章建议用 `grep -c` 搜索 `adsbygoogle.js`。这在技术博客上很容易误判。读者正在看的这一段就包含该字符串，全文搜索会把说明文字算进去。还有一种情况是页面包含加载逻辑，但当前域名没有触发它。

测试时打开浏览器的网络面板，筛选 `adsbygoogle.js`，每次切换前清空记录。本站的预期行为如下。

1. 从主站首页进入本文，首页不请求，本文请求一次。
2. 从本文点进[内容整改清单](/posts/adsense-low-value-content-recovery/)，目标文章不请求，旧页面的广告脚本也不应保留。
3. 在副站直接打开本文，正文照常显示，不请求广告脚本。

测试时要留意浏览器扩展是否拦截了请求。所有权验证用的 `meta` 标签可以在无广告页面上保留。页面请求行为与原创性是两项独立检查，技术验收通过后，还要依据[复制内容政策](https://support.google.com/publisherpolicies/answer/11190248?hl=zh-Hans)核对文章本身。

关于不同部署方式的取舍，可继续看[静态博客反向代理与域名替换](/posts/static-site-reverse-proxy-domain-rewrite-guide/)。
