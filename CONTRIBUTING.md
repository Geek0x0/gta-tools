# Contributing

感谢参与 GTA Tools。本项目是 GTA6 非官方粉丝项目，与 Rockstar Games / Take-Two Interactive 无关；第三方数据与素材的署名边界见 [NOTICE.md](NOTICE.md)。

## 本地环境

- Node.js `>=24 <25`，npm `11.21.3`（`package.json` 的 `engines` 与 `packageManager`）。
- 安装依赖：

```sh
npm install
```

- 启动开发服务器：`npm run dev`。执行过数据导入后需重启开发服务器，`public/` 下重新生成的文件不会被运行中的服务器拾取。
- 可选：本地使用 vice.city 代理功能时，在 `.dev.vars` 中配置 `VICE_CITY_API_KEY`（`.dev.vars` 已被 git 忽略，不要提交）。

## 测试与构建

提交前至少运行：

```sh
npm test
npm run test:coverage
npm run test:e2e
npm run test:visual
npm run build
```

首次运行 E2E 前安装 Chromium：`npx playwright install chromium`。

- `npm test` 运行 Vitest 全量测试（node 环境为主，React 页面测试使用 jsdom）。
- `npm run build` 执行 `tsc -b` 类型检查、Vite 构建和 `scripts/clean-build.ts` 清理。
- 改动数据或资源相关逻辑时，额外运行 `npm run assets:verify`；需要校验构建产物时用 `npm run assets:verify -- --require-dist`。
- 新增测试放在对应模块旁的 `*.test.ts` / `*.test.tsx`。业务代码不得为测试引入依赖；测试工具仅允许 `@vitest/coverage-v8`、`@playwright/test`、`@axe-core/playwright` 三个已批准例外。
- E2E 使用固定版本、UTC 时区和网络拦截；视觉基线只能用 `npm run test:visual:update` 更新，并须人工审查截图 diff 后与对应改动一同提交。

## 数据与资源规则

### 永久项目级策略

这是**永久（permanent）的项目级策略**：大型/生成资源只由 CI 获取与恢复，不存储在仓库中，适用于所有分支与后续功能。

- 不要提交 `public/img`、`public/tiles-aerial`、PMTiles 归档等生成资源；它们在 `.gitignore` 中（gitignored / 不提交 / 不入库）。CI 从 Actions 缓存恢复，缓存键为已提交的 `scripts/spec/asset-manifest.json`。
- 不要提交 `.source` 标记文件；源标记写入 `.cache/source-markers`，构建会从 `dist` 移除 `.dev.vars` 与 `.source`。
- `public/data` 的 JSON、`scripts/spec` 下的固定 spec、清单与固定快照归档是 source-of-truth，按当前 P0-A2 设计继续提交；其余大体积/可再生产物不入库。
- `tests/e2e/__screenshots__/**/*.png` 是测试 source-of-truth 的唯一图片例外，单文件不超过 1 MiB；仍永不提交 `public/img`、瓦片或 PMTiles。

### 提交守卫（pre-commit + CI）

上述策略由 `scripts/lib/resourceGuard.ts` 代码化执行，入口是 `npm run guard:resources`：

- 拒绝 `public/img/`、`public/tiles-aerial/`、`dist/`、`.cache/` 下的文件，拒绝 PMTiles/图片/音视频/字体等二进制扩展名（大小写不敏感），拒绝任何严格大于 1 MiB 的单个文件（恰好 1 MiB 允许）。
- 白名单先于所有规则判断：`public/data/**/*.json`、`scripts/spec/asset-manifest.json`、`scripts/spec/gtavimap-2026-12-16.zip`、`public/favicon.svg`。
- 启用本地 pre-commit 钩子（只检查暂存文件）：

```sh
git config core.hooksPath .githooks
```

- CI 在 `npm ci` 之前运行 `npm run guard:resources`，检查全部已跟踪文件。

### 刷新与校验

- 生成/刷新数据：`npm run data`（需要网络与 `.cache`）。
- 校验清单与文件一致：`npm run assets:verify`（构建后加 `-- --require-dist`）。
- 改动 `public/data` 或 `scripts/spec/asset-manifest.json` 前后，先从 `main` 触发 Data Refresh 填充缓存：

```sh
gh workflow run data-refresh.yml --ref main
```

- Data Refresh 会依次运行 `npm test`、`npm run data`、`npm run assets:verify`，上传生成产物并（仅 main）保存缓存；若 `public/data` 或清单相对上游漂移则失败，需要审查产物后提 PR。流程细节见 [docs/data-pipeline.md](docs/data-pipeline.md)。

## 修改指南

- 保持改动聚焦，不混入无关重构或格式化噪音。
- 复用现有模块与命名（`scripts/lib`、`src/lib`、`worker`），不要绕过既有校验。
- 涉及部署、缓存、资源清单的行为变更，同步更新 `docs/data-pipeline.md` / `docs/deploy-runbook.md`。

## PR checklist

提交 PR 前逐项确认：

- [ ] `npm test` 通过。
- [ ] `npm run test:coverage`、`npm run test:e2e` 与 `npm run test:visual` 通过。
- [ ] `npm run build` 通过。
- [ ] 涉及资源/清单时 `npm run assets:verify` 通过。
- [ ] `npm run guard:resources` 通过（或已用 `git config core.hooksPath .githooks` 启用 pre-commit 钩子）。
- [ ] 未提交 `public/img`、`public/tiles-aerial`、PMTiles 归档或 `.source` 等生成/大型资源（仓库不存储这类资源）。
- [ ] 未提交 `.dev.vars`、密钥或本地缓存。
- [ ] 变更了 `public/data` 或 `scripts/spec/asset-manifest.json` 时，已从 `main` 触发 Data Refresh 并确认缓存保存成功。
- [ ] 新增第三方数据/素材时，更新 [NOTICE.md](NOTICE.md) 的来源与许可说明。
- [ ] 行为变更同步更新相关文档。
