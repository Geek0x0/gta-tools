# 测试策略：从单元覆盖到真实浏览器与视觉回归

本文是 `docs/superpowers/plans/2026-12-18-test-coverage-e2e-visual.md` 的规格说明，记录目标、分层、门槛与政策例外。实现以本文为准。

## 现状（2026-12-18 实测）

- Vitest 84 个测试文件 / 446 个用例全绿，约 2.2 s；其中 17 个 jsdom 文件（66 个用例），其余为 node。
- v8 覆盖率：语句 79.62%、分支 71.71%、函数 72.29%、行 82.36%。没有覆盖率依赖、阈值或 CI 上报。
- 最薄弱区域：`src/pages` 行覆盖 60.4%；`MapPage.tsx` 9.8%；`GuidePlacesPage.tsx`、`GuideStoryPage.tsx` 从未被加载；`CatalogTabs` 61.7%；`CollectPage` 57.1%。
- 7 个 CLI 入口脚本（`import-data`、`write-search-index`、`verify-assets`、`check-resources`、`benchmark-competitors`、`clean-build`、`smoke`）从未被测试加载。
- 没有真实浏览器测试、视觉回归、可访问性测试、性能预算测试；没有 lint。
- jsdom 依赖每个文件顶部 `// @vitest-environment jsdom` 注解，新增 `.test.tsx` 漏注解会在 node 环境静默失败。

## 目标

1. 语句/分支/函数/行覆盖率建立可持续的 CI 门槛，只允许上调。
2. 所有 `src/pages` 与 `src/components` 至少有渲染或交互测试；Leaflet/PMTiles 等浏览器能力由 E2E 覆盖。
3. 用 Playwright 覆盖导航、地图、搜索、进度持久化、导入导出、深链、移动端布局。
4. 用 Playwright 截图基线覆盖主要页面与关键状态，差异在 CI 阻断。
5. 用 axe 覆盖主要路由的 WCAG A/AA 严重问题。
6. CLI 入口的参数解析、退出码、编排前置检查可测试。

## 分层

| 层 | 工具 | 环境 | 职责 |
|---|---|---|---|
| 单元 | Vitest | node | 纯函数、builder、数据变换 |
| 组件/页面 | Vitest + Testing Library | jsdom | DOM 结构、交互、状态分支；不测 Leaflet 渲染 |
| 数据契约 | Vitest | node | 已提交 JSON 的 schema、计数、交叉引用、体积预算 |
| 基础设施即代码 | Vitest | node | CI 工作流、`_headers`、资源守卫、文档一致性 |
| Worker | Vitest | node | 代理白名单、分页、超时、缓存、限流 |
| E2E | Playwright | Chromium 桌面 + 移动 | 真实路由、真实 Leaflet、localStorage、文件上传下载 |
| 视觉回归 | Playwright `toHaveScreenshot` | Chromium 桌面 + 移动 | 页面与关键状态像素基线 |
| 可访问性 | `@axe-core/playwright` | Chromium 桌面 | WCAG A/AA 规则扫描 + 键盘可达性 |
| 部署后 | `scripts/smoke.ts` | 真实网络 | 线上 URL 冒烟，失败回滚 |

## 覆盖率门槛

- 初次门槛取实测值下方约 1 个百分点：语句 78、分支 70、函数 71、行 81。
- 每次提高覆盖后按“实测向下取整减 1”上调，禁止下调；下调必须在 PR 说明中给出理由。
- 覆盖率包含 `src/**`、`worker/**`、`scripts/**`，排除测试文件、类型声明、`src/main.tsx`、`src/test/**`、`scripts/spec/**`。
- CI 运行 `npm run test:coverage` 并上传 `coverage/` 产物；阈值不通过即失败。

## 浏览器测试原则

- 所有 E2E 使用 Vite 开发服务器（`127.0.0.1:4173`），固定 `APP_VERSION=0.1.0`、`APP_COMMIT=abc1234`，避免版本号漂移。
- 固定 `locale=zh-CN`、`timezone=UTC`、`colorScheme=dark`、`reducedMotion=reduce`、`deviceScaleFactor=1`。
- 禁止真实外网：拦截 `map-tiles.b-cdn.net`（HD PMTiles）、`/tiles-aerial/**`、第三方图片域名；瓦片用内联 1×1 PNG 代替，不新增二进制夹具。
- E2E 默认 `base: "aerial"` 跳过 HD 探测，保证确定性；HD 回退单独用一条用例覆盖。
- 地图就绪以 `.map[data-map-ready="1"]` 为准，不靠固定 sleep。
- 每个路由断言无横向溢出（`scrollWidth <= clientWidth + 1`）。

## 视觉回归政策

- 基线提交到 `tests/e2e/__screenshots__/`，每个 PNG ≤ 1 MiB，总数 ≤ 15 MiB，仅限 Chromium。
- 这是资源策略的显式例外：基线是测试的 source-of-truth，不是部署产物；`public/img`、`public/tiles-aerial`、PMTiles 仍然永不入库。
- `scripts/lib/resourceGuard.ts` 只放行该目录下的 `*.png`，其他位置的 PNG 继续拦截。
- 更新基线只能通过 `npm run test:visual:update`，并在 PR 中人工查看 diff；禁止 CI 自动更新。
- 截图前等待 `document.fonts.ready`、地图就绪、网络空闲；动画与光标由配置关闭。
- Playwright 升级导致基线漂移时，在同一 PR 内重新生成并说明原因。

## 可访问性政策

- axe 扫描 `/map`、`/collect`、`/guide`、`/guide/story`、`/catalog/vehicles`、`/more`。
- 阻断 `critical`；`serious` 只允许 `color-contrast` 进入已知问题清单，清单在 `tests/e2e/fixtures/a11y.ts` 中集中维护并注明原因。
- 键盘用例：Tab 可达主导航与搜索框；筛选按钮可回车打开面板；对话框有可访问名称。

## 依赖与文档政策

- 新增测试依赖仅限：`@vitest/coverage-v8`（与 vitest 同版本）、`@playwright/test`、`@axe-core/playwright`。
- CONTRIBUTING 中“不要引入新依赖来完成测试”改为：业务代码不得为测试引入依赖；上述测试工具是经批准的例外。
- README、CONTRIBUTING、AGENTS.md 补充 `test:coverage`、`test:e2e`、`test:visual` 命令与基线更新流程；`scripts/lib/repoDocs.test.ts` 与 `ciWorkflow.test.ts` 同步校验。

## 非目标

- 不测上游数据准确性或第三方 URL 存活（网络不确定；由 Data Refresh 与部署后 smoke 负责）。
- 不做性能/包体积预算门禁（本次只记录，不阻断）。
- 不在真实生产环境跑写操作型 E2E；生产只保留 `npm run smoke`。
- 不引入 ESLint 或格式化工具。