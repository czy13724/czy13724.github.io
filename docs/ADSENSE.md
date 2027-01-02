# AdSense 配置说明

## 哪些页面会请求广告

只有页面位于 `https://czy13724.github.io` 且文章路径在 [adPaths 清单](../src/config/siteConfig.ts) 中时，浏览器才加载自动广告。旧入口的跳转响应不提供正文。浏览器抵达主站后按目标页面判断广告资格。预览环境、其他文章和功能页不请求广告。跨文章进入或离开清单内的页面时，浏览器重新加载文档，防止广告脚本随 Swup 保留。

保留原有的 `google-adsense-account` 元标记和 [ads.txt](../public/ads.txt)。这两项用于验证和发布商声明，不能证明广告已获批准。广告清单是本站的编辑决定。Google 会[审核整个网站](https://support.google.com/adsense/answer/7584263?hl=zh-Hans)，所有公开内容仍需满足[复制内容政策](https://support.google.com/publisherpolicies/answer/11190248?hl=zh-Hans)。

## 2026-12-26 文章筛查

本轮按正文、引用、示例和现有素材筛查 47 篇，保留全部地址。没有足够证据认定某篇抄袭，也未逐篇完成站外比对或版权核验。以下分组用于安排编辑检查。

| 处理 | 篇数 | 文章与依据 |
| --- | ---: | --- |
| 修订并允许加载 | 3 | [图片 404](../src/content/posts/astro-static-assets-404-debugging.md)、[构建验收](../src/content/posts/astro-ci-prelaunch-verification-pipeline.md)、[双域名核验](../src/content/posts/static-site-technical-seo-crawlability-checklist.md)。已核实路径、失败样本或实际页面输出。 |
| 修订，保持无广告 | 3 | [AdSense 自查](../src/content/posts/adsense-low-value-content-recovery.md)、[内容集群](../src/content/posts/static-blog-content-cluster-strategy.md)、[反代换域名](../src/content/posts/static-site-reverse-proxy-domain-rewrite-guide.md)。修正复审门槛、流量推断和双域名示例。 |
| 保留，保持无广告 | 6 | OpenClaw 入门、安装、部署选型、Discord、飞书、Telegram。对照上游文档，区分引用步骤与实机观察。 |
| 保留，保持无广告 | 5 | Git 提交、冲突、变基、同步 Fork、GitHub Actions。复核示例仓库、截图来源和执行结果。 |
| 保留，保持无广告 | 5 | GitHub Pages 建站、Astro 本地预览、Jekyll 构建错误、质量检查、SEO。区分历史方案与当前构建流程。 |
| 保留，保持无广告 | 10 | acme.sh、AMH、Cloudflare Pages、Docker DNS、Docker 反代、Linux 基线、Nginx 502/504、Nginx Proxy Manager、SSH、Uptime Kuma。需按各自版本和环境验证。 |
| 保留，保持无广告 | 7 | JavaScript Mock、macOS 终端、Next.js、Python 重命名、TypeScript、Copilot、Tailwind。需核实输入、环境和输出。 |
| 保留，保持无广告 | 5 | iPad、Obsidian 与 Notion、WebP 与 AVIF、开发文档写作、旧文维护。需区分个人判断、示例和有记录的测量值。 |
| 保留，保持无广告 | 3 | 数字断舍离、慢写作、周末自托管日记。保留个人叙述，不代写经历。 |

## 2026-12-26 第二轮内容复核

上表记录首轮筛查时的分组。第二轮保留全部 47 篇的地址和原有 3 个广告入口。其余 44 篇逐篇选取一段公开文字进行检索，返回摘要未发现第三方逐字匹配。抽样结果不能证明全文原创，也不代表已获得全部素材授权。

AMH、Git 同步和飞书教程原有的 10 张截图已退出发布目录。需要查看界面时，请使用正文中的官方资料。没有可确认来源的截图就用步骤、表格和可复现的测试替代。以后补图时先核对授权与脱敏情况，检查原图地址是否也被其他文章用作演示。

图片 404 教程现在用 `public/img/header_ic.jpg` 验证错误路径。构建后执行文中检查，再按文中说明只修改内存中的一个引用。正常检查应成功，反例应退出 1 并标出缺图页面。Python 批量改名教程另附临时目录自测。内容核验和广告资格分别判断，本轮未提交 AdSense 复审。

## 2027-01-02 复审后检查

上次复审仍收到复制内容提示，通知没有给出具体违规页面。版本 `cabd377` 在 GitHub Pages、自定义域名和 Vercel 项目默认域名上分别提供了相同的三篇广告候选文章。九个请求均直接返回 200，正文按路径比较相同，规范网址全部指向主站。规范标签解决了网址声明，仍然有多个主机在发布相同内容。

将两个旧入口改为 [Vercel 永久跳转](DEPLOYMENT.md#发布后检查旧链接)，不改变主站文章地址、广告清单或验证资料。此举解决了实测的重复入口，无法确认 Google 的具体拒审原因。复审前仍应核对引用许可和文章独立价值，参见 [Google 的站点质量建议](https://adsense.googleblog.com/2012/04/tips-for-creating-high-quality-sites.html)。

## 验收与维护

1. 在项目根目录运行 `pnpm run verify`。已有构建时可直接运行 `node scripts/verify-dist.mjs`。本轮使用 Node.js 26 和 pnpm 11.5.3。脚本检查博客 HTML、主站规范网址、验证标记、广告入口、正文跨文章链接和站内图片。
2. 发布后按照部署说明检查两个旧入口。再从旧入口打开 `/posts/static-site-technical-seo-crawlability-checklist/`，确认地址栏和规范网址均指向主站同一路径。用网络面板检查最终文章页应请求一次 `adsbygoogle.js`，无需点击广告。
3. 从上文点进内容整改清单，再进入图片排错文章。主站从有广告到无广告再到有广告。核对首页、归档、404、隐私页无广告，主站 `/ads.txt` 仍正常返回。
4. 新文默认无广告。确认来源、素材使用权限和正文提供的实际价值后，才将带首尾斜杠的完整路径加入 `adPaths` 并重新验收。移出清单即可停止该页加载广告，不影响文章访问。
