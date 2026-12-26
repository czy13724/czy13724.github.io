# 部署流程说明

本站采用 GitHub Actions 自动化构建并部署至 GitHub Pages：

- **代码触发**：推送 `master` 分支自动触发 CI 构建。
- **发布分支**：编译产物自动发布到 `gh-pages` 分支根目录。
- **主站** 使用 `https://czy13724.github.io/`。由 `src/config/siteConfig.ts` 统一指定规范网址、站点地图、订阅源和广告允许来源，构建时不再读取 `SITE_URL`。
- **副站** 保留 `https://www.levifree.com/` 的现有访问方式。两个入口使用相同的构建版本，保留主站的绝对规范网址，不整页替换域名。仓库不提供 `public/CNAME`。
- **关键标记**：`public/.nojekyll` 用于防止 GitHub Pages 拦截 Astro 的 `_astro/` 静态资源。
- **本地验收** 运行 `pnpm run verify` 构建并检查产物。已有工作流仍运行 `pnpm build`。发布后按 [AdSense 说明](ADSENSE.md) 核对两个线上入口。
