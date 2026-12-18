# GTA Tools

GTA6（Leonida）非官方互动地图与资料站：地图点位、收集进度、剧情/帮派/抢劫攻略、载具与物品目录，以及一个代理 vice.city API 的 Cloudflare Worker。本项目与 Rockstar Games、Take-Two Interactive 无关，详见 [NOTICE.md](NOTICE.md)。

## 功能

- **互动地图**：Leaflet 地图叠加 GTAVIMap 点位与高清底图；高清瓦片通过 `pmtiles` 读取 GTAVIMap CDN 上的归档，探测失败时回退到本地卫星图。
- **收集追踪**：按分类记录已收集点位，进度保存在本地。
- **攻略**：剧情任务、帮派、抢劫与秘籍页面。
- **目录**：载具、武器、动物、服装、纹身、理发、手表等条目，附图片与中英文名称。
- **在线补充**：`/api/vc/*` 由 Worker 代理 vice.city，用于可选的在线图片与角色/帮派索引；未配置密钥时相关功能返回结构化错误，不影响静态内容。
- **静态优先**：核心数据来自已提交的 `public/data`，不依赖在线服务即可浏览。

## 技术栈

- Vite + React 19 + TypeScript，路由使用 React Router。
- Leaflet 地图，`pmtiles` 读取高清底图归档。
- Cloudflare Workers（`worker/index.ts`）+ 静态资源托管，Wrangler 部署。
- Vitest + Testing Library 测试。

## 环境要求

- Node.js >=24 <25（见 `package.json` 的 `engines`）。
- npm@11.21.3（`packageManager` 字段锁定；CI 使用 `npm ci`）。
- 本地生成数据需要网络访问与 `.cache` 目录；高清底图/图片资源体积较大，见下文资源策略。

## 快速开始

```sh
npm install
npm run dev
```

`npm run dev` 启动本地 Vite 开发服务器。若刚执行过 `npm run data`，需重启开发服务器，因为 `public/` 下重新生成的文件不会被已运行的服务器拾取。

## 常用命令

| 命令 | 说明 |
|---|---|
| `npm install` | 安装依赖（CI 用 `npm ci`）。 |
| `npm run dev` | 启动本地开发服务器。 |
| `npm test` | 运行 Vitest 全量测试。 |
| `npm run test:coverage` | 运行 Vitest 并检查覆盖率门槛。 |
| `npm run test:e2e` | 运行 Playwright 端到端、视觉与可访问性测试；首次运行前执行 `npx playwright install chromium`。 |
| `npm run test:visual` | 运行 Playwright 视觉回归。 |
| `npm run build` | `tsc -b` 类型检查、Vite 构建，并运行 `scripts/clean-build.ts` 清理 `dist`。 |
| `npm run preview` | 预览构建产物。 |
| `npm run data` | 下载上游数据并重新生成 `public/data`、`public/img`、`public/tiles-aerial` 与 `scripts/spec/asset-manifest.json`。 |
| `npm run assets:verify` | 校验资源清单与实际文件一致；加 `-- --require-dist` 同时校验 `dist`。 |
| `npm run guard:resources` | 检查已跟踪（或 `-- --staged` 指定的暂存）文件，阻止提交大型/生成静态资源；pre-commit 钩子与 CI 都会运行。 |
| `npm run smoke` | 对部署地址做冒烟检查；可用 `SMOKE_BASE_URL` 指定地址。 |
| `npm run deploy` | 构建后用 Wrangler 部署。 |
| `npm run types` | 生成 Wrangler 类型。 |

## 数据与资源策略（永久项目级策略）

这是**永久（permanent）的项目级策略**，适用于所有分支与后续功能，而不是某一次任务的临时约定。

- **大型/生成资源只由 CI 获取与恢复，永不提交到 git**：`public/img`、`public/tiles-aerial`、PMTiles 归档等都在 `.gitignore` 中（gitignored / 不提交 / 不入库）。主部署从 Actions 缓存恢复这些资源，缓存键由已提交的 `scripts/spec/asset-manifest.json` 决定；缓存未命中会直接失败，而不是回退到仓库中的副本。
- **允许保留已提交的小体积数据**：`public/data` 的 JSON、`scripts/spec` 下的固定 spec/清单（含固定快照归档 `scripts/spec/gtavimap-2026-12-16.zip`）属于 source-of-truth，按当前 P0-A2 设计继续提交，便于复现与审查。
- **生成流程**：`npm run data` 会写入生成资源与清单。CI 的 Data Refresh 工作流运行 `npm test`、`npm run data`、`npm run assets:verify`，上传产物并（仅 main）保存缓存；若 `public/data` 或清单相对上游漂移则失败并提示提 PR。
- **提交守卫（代码化执行）**：`npm run guard:resources` 由 `scripts/lib/resourceGuard.ts` 实现：`public/img/`、`public/tiles-aerial/`、`dist/`、`.cache/` 前缀，PMTiles/图片/音视频/字体等二进制扩展名，以及任何严格大于 1 MiB 的单个文件都会被拒绝。白名单先于所有规则判断：`public/data/**/*.json`、`scripts/spec/asset-manifest.json`、`scripts/spec/gtavimap-2026-12-16.zip`、`public/favicon.svg`。启用本地 pre-commit 钩子：
- `tests/e2e/__screenshots__/**/*.png` 是测试 source-of-truth 的唯一图片例外，单文件不超过 1 MiB；仍永不提交 `public/img`、瓦片或 PMTiles。

```sh
git config core.hooksPath .githooks
```

CI 在 `npm ci` 之前运行同一检查（`npm run guard:resources`）。
- **本地验证**：`npm run data`、`npm test`、`npm run build`、`npm run assets:verify -- --require-dist`、`npm run guard:resources`。源标记写入 `.cache/source-markers`，构建会从 `dist` 移除 `.dev.vars` 与 `.source`。

细节见 [docs/data-pipeline.md](docs/data-pipeline.md)。

## 部署与 CI

主部署由 `.github/workflows/ci.yml` 在推送到 `main` 时执行：恢复按清单键控的资源缓存、`npm run build`、`npm run assets:verify -- --require-dist`、`npx wrangler deploy`，随后对 `https://gta-tools.kody-shi.workers.dev` 运行冒烟检查；冒烟失败会自动执行 `npx wrangler rollback --yes`。

首次发布前或改动 `public/data` / `scripts/spec/asset-manifest.json` 后，先从 `main` 触发 Data Refresh 以填充缓存：

```sh
gh workflow run data-refresh.yml --ref main
```

完整流程与回滚步骤见 [docs/deploy-runbook.md](docs/deploy-runbook.md)。高清底图若需自托管，见 [docs/r2-selfhost-plan.md](docs/r2-selfhost-plan.md)（当前仍使用 GTAVIMap CDN，自托管为预案）。

## 环境变量与密钥

- `VICE_CITY_API_KEY`：Worker 代理 vice.city 所需的 API Key（`wrangler.jsonc` 中声明为必需 secret）。本地开发写入 `.dev.vars`（已被 git 忽略），生产用 `npx wrangler secret put VICE_CITY_API_KEY`。
- `SMOKE_BASE_URL`：可选，`npm run smoke` 的目标地址，默认为部署地址。

```sh
SMOKE_BASE_URL=https://gta-tools.kody-shi.workers.dev npm run smoke
```

## 文档

- [docs/data-pipeline.md](docs/data-pipeline.md)：数据导入、资源清单与刷新流程。
- [docs/deploy-runbook.md](docs/deploy-runbook.md)：部署、冒烟检查与回滚。
- [docs/r2-selfhost-plan.md](docs/r2-selfhost-plan.md)：高清底图 R2 自托管预案。
- [docs/testing.md](docs/testing.md)：测试分层、覆盖率、浏览器测试与基线更新流程。
- [CONTRIBUTING.md](CONTRIBUTING.md)：本地开发、测试、数据规则与 PR 清单。
- [NOTICE.md](NOTICE.md)：第三方数据与素材署名。

## 许可与署名

代码以 MIT 许可发布，见 [LICENSE](LICENSE)（Copyright (c) 2026 GTA Tools contributors）。第三方数据、图片与地图素材不在此 MIT 许可范围内，其来源与许可见 [NOTICE.md](NOTICE.md)；其中 GTAVIMap 点位数据为 CC BY 4.0，地图影像版权归 Rockstar Games，本项目为非官方粉丝项目。
