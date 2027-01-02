---
title: "三处网址指向同一篇文章：用响应头查清 canonical 和跳转的区别"
published: 2026-11-25
updated: 2027-01-02
description: "一次 GitHub Pages 与 Vercel 并行发布的排查记录。对照三篇文章的九个响应，检查旧链接的第一跳、最终地址和查询参数。"
tags: ["SEO", "静态网站", "AdSense", "可抓取性"]
category: "内容运营"
---

博客的规范网址改回 GitHub Pages 之后，用旧域名请求文章仍然会得到全文。响应状态是 200，页面源码里的 canonical 却已经指向主站。再查上次提交的部署记录，同一次推送还发布到了 Vercel。除了自定义域名，项目默认域名也能读到文章。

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

## 第二次检查，三个入口都返回了全文

第一次修订把 Astro 的 `site` 设为 `https://czy13724.github.io/`，再在布局中拼出完整网址。

```astro
<link rel="canonical" href={new URL(Astro.url.pathname, Astro.site).href} />
```

2027 年 1 月 2 日，针对[版本 cabd377](https://github.com/czy13724/czy13724.github.io/commit/cabd377219e0d664f81f741d6ffde785b1d647d9)，复查了本文、[图片排错](/posts/astro-static-assets-404-debugging/)和[构建验收](/posts/astro-ci-prelaunch-verification-pipeline/)。请求时不跟随重定向，取每页 `.markdown-content` 的文字，合并连续空白后按相同路径比较。

| 请求的域名 | 三篇文章的首次响应 | 规范网址指向 GitHub | 与主站正文一致 |
| --- | --- | --- | --- |
| `czy13724.github.io` | 全部 200 | 3 篇 | 对照组 |
| `www.levifree.com` | 全部 200 | 3 篇 | 3 篇 |
| `czy13724-github-io.vercel.app` | 全部 200 | 3 篇 | 3 篇 |

只验 canonical，九次检查都会通过。可是旧域名的服务器已经把文章发给了浏览器。想让旧链接打开主站，需要让旧入口返回指向同一路径的永久重定向。[Google 搜索中心的说明](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls?hl=zh-cn)也区分了这两种用途。

## 分两次检查旧链接

先挑一篇有层级的文章，加一个便于辨认的查询参数。只测试首页时，就算所有文章都错误地跳到首页，也看不出区别。

```bash
for host in www.levifree.com czy13724-github-io.vercel.app; do
  url="https://$host/posts/astro-static-assets-404-debugging/?ref=alias"
  curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' "$url"
  curl -sSL --max-redirs 4 -o /dev/null -w '%{http_code} %{url_effective}\n' "$url"
done
```

第一行检查旧入口，目标是 `308` 并指向 `https://czy13724.github.io/posts/astro-static-assets-404-debugging/?ref=alias`。第二行跟到最后，目标是同一地址返回 `200`。若第一行就是 `200`，旧入口仍在直接响应。若结尾丢了文章路径或参数，要检查跳转规则怎样拼接目标网址。

另一个容易误判的入口是裸域名。调整前，`levifree.com` 已返回 308，但它只跳到了 `www.levifree.com`。只看第一行的状态码，会漏掉下一跳仍在提供全文的情况。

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
3. 从旧链接进入本文时，先确认地址栏已变成主站。跳转响应没有文章正文，最终页面按主站的规则加载广告。

测试时要留意浏览器扩展是否拦截了请求。所有权验证用的 `meta` 标签可以在无广告页面上保留。页面请求行为与原创性是两项独立检查，技术验收通过后，还要依据[复制内容政策](https://support.google.com/publisherpolicies/answer/11190248?hl=zh-Hans)核对文章本身。

关于不同部署方式的取舍，可继续看[静态博客反向代理与域名替换](/posts/static-site-reverse-proxy-domain-rewrite-guide/)。
