# 部署流程说明

本站采用 GitHub Actions 自动化构建并部署至 GitHub Pages：

- **代码触发**：推送 `master` 分支自动触发 CI 构建。
- **发布分支**：编译产物自动发布到 `gh-pages` 分支根目录。
- **主站** 使用 `https://czy13724.github.io/`。由 `src/config/siteConfig.ts` 统一指定规范网址、站点地图、订阅源和广告允许来源，构建时不再读取 `SITE_URL`。
- **旧入口** Vercel 仍跟踪 `master`。[vercel.json](../vercel.json) 将 `www.levifree.com` 和 `czy13724-github-io.vercel.app` 上的博客请求永久跳转到 GitHub Pages 的相同路径，保留查询参数。只匹配这两个主机，排除 `/api` 和 `/api/` 下的接口。裸域名 `levifree.com` 在域名层先跳到 `www`。主站不设置 `public/CNAME`。
- **关键标记**：`public/.nojekyll` 用于防止 GitHub Pages 拦截 Astro 的 `_astro/` 静态资源。
- **本地验收** 运行 `pnpm run verify` 构建并检查产物。已有工作流仍运行 `pnpm build`。发布后按 [AdSense 说明](ADSENSE.md) 核对两个线上入口。

## 发布后检查旧链接

等待 Vercel 和 GitHub Pages 的生产部署都成功。在项目根目录执行下列检查，分别校验两个旧域名的第一跳、路径、查询参数和主站的最终状态。若只检查跟随跳转后的 200，旧站直接显示正文也会通过。Vercel 的 [host 条件](https://vercel.com/docs/project-configuration/vercel-json#redirects) 需要在线上验证。

```bash
set -eu
path='/posts/astro-static-assets-404-debugging/?ref=alias'
target="https://czy13724.github.io$path"
for host in www.levifree.com czy13724-github-io.vercel.app; do
  first=$(curl -sS --max-time 20 -o /dev/null -w '%{http_code} %{redirect_url}' "https://$host$path")
  echo "$host $first"
  test "$first" = "308 $target"
done
test "$(curl -sS --max-time 20 -o /dev/null -w '%{http_code}' "$target")" = 200
```

浏览器可能缓存 308。回滚规则后，使用未缓存的请求检查实际响应。
