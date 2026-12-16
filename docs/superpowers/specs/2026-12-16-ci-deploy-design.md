# CI 部署设计

## 目标

为 `Geek0x0/gta-tools` 增加 GitHub Actions：

- PR：运行 `npm test` 和 `npm run build`，不部署。
- push 到 `main`：运行测试和构建，然后部署到 Cloudflare Workers。

## 非目标

- 不把 `VICE_CITY_API_KEY` 放进 GitHub 仓库或 GitHub Secrets。
- 不做 Cloudflare Preview 部署或 R2 配置。
- 不修改应用代码和 `wrangler.jsonc`。

## 方案

使用单个 GitHub Actions workflow（`.github/workflows/ci.yml`），直接使用项目锁定的 Wrangler 版本，不引入额外部署 action：

1. `actions/checkout` 拉取代码。
2. `actions/setup-node` 使用 Node 24 和 npm 缓存。
3. `npm ci` 安装依赖。
4. `npm test` 运行测试。
5. `npm run build` 构建前端和 Worker。
6. 仅在 `push` 到 `main` 时执行 `npx wrangler deploy`。

部署步骤使用 GitHub Secrets：

- `CLOUDFLARE_API_TOKEN`：允许编辑 Workers 的 API Token。
- `CLOUDFLARE_ACCOUNT_ID`：Cloudflare 账户 ID。

生产环境的 `VICE_CITY_API_KEY` 继续保存在 Cloudflare Worker Secret 中；已有 Worker 部署时会继承该 Secret。首次部署或 Secret 尚未设置时，需要先在 Cloudflare 配置。

## 验收

- 开 PR 时 workflow 只运行测试和构建，不部署。
- 合并或 push 到 `main` 时自动部署。
- GitHub Actions 日志显示部署成功，Worker 地址可访问。
