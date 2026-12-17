# 高清底图全量自托管预案（R2 免费额度）

> 记录时间：2026-12。触发条件：GTAVIMap CDN（map-tiles.b-cdn.net）不可用或停止服务时执行。
> 2026-12 更新：CDN 已下线展开的 JPG 瓦片路径，前端改为直接读取 `day_v4.pmtiles` /
> `night_v4.pmtiles`（`src/pages/MapPage.tsx` 的 `HD_ARCHIVES`）。若需自托管，只需把这两个
> PMTiles 文件放到 R2 并改 `HD_ARCHIVES` 的 URL 即可，无需再镜像 4.6 万个小文件。

## 现状（执行前请重新核实）

- 前端通过 `pmtiles` 库的 `leafletRasterLayer` 读取 CDN 上的 PMTiles v3 归档：
  `https://map-tiles.b-cdn.net/assets/gtavi/{day_v4|night_v4}.pmtiles`。
  见 `src/pages/MapPage.tsx` 的 `HD_ARCHIVES`、`HdArchive` 与 `hdLayer`。
- 地址换算在 `src/lib/geo.ts` 的 `pmTileAddress`：应用内缩放 z 对应归档缩放 z+8，
  归档坐标 x = 127·2^z + x，y = 127·2^z + y（z 为应用内缩放）。缩放范围 z8–z16（应用内 0–8）。
- CDN 上 PMTiles 路径带版本号（当前 v4）。
- 健康检查：`probeHdTiles()` 读取归档中 z0 对应的瓦片，失败则回退本地卫星图并提示。
- 瓦片本身是 Rockstar 游戏素材，GTAVIMap 仅是使用方；署名要求（地图角落的 GTAVIMap 链接）
  在自托管后仍需保留，点位数据来源也是它（CC BY 4.0）。

## 数据规模（2026-12 实测）

| 缩放（应用内） | 归档 z | 每套瓦片数 | 体积（约） |
|---|---|---|---|
| 0–7 | z8–z15 | 6,792 | 74 MB |
| 8 | z16 | 16,142 | 113 MB |
| 合计（单套） | | 22,934 | 187 MB |

日间+夜间两套合计约 **4.6 万个文件、360 MB**。

## 为什么不能直接放 Workers 静态文件

免费版每次部署上限 20,000 个文件（付费版 100,000，单个文件 25 MiB）。
全量瓦片文件数超限，所以走 R2 对象存储。

## R2 免费额度（2026-11 官方文档）

- 存储 10 GB/月、Class A（写）100 万次/月、Class B（读）1000 万次/月、出站流量免费。
- **前提：账户必须绑定支付方式（信用卡/PayPal）才能开通 R2，额度内不扣费。**
- 个人+朋友使用远达不到读请求上限。

## 执行步骤

1. **开通 R2**：Cloudflare 后台 → R2 → 开通（需绑支付方式）→ 建桶，如 `gta-tiles`。
2. **公开访问**：桶设置 → Public access。
   - 简单做法：启用 r2.dev 子域名（有速率限制，个人用够）。
   - 更好：绑自定义域名（需自有域名且 DNS 托管在 Cloudflare，免费）。
   两种方式的公开 URL 都不消耗 Worker 请求次数。
3. **下载归档**：直接保存 `day_v4.pmtiles` 与 `night_v4.pmtiles` 两个文件（合计约 360 MB）。
   若 CDN 已不可用，可从其他镜像或旧归档获取 PMTiles v3（JPEG）。
4. **上传 R2**：用 `wrangler r2 object put` 或 S3 兼容 API 上传这两个文件到桶根目录，
   保持文件名不变。注意设置较长的 `Cache-Control`。
5. **改前端一处**：`src/pages/MapPage.tsx` 的 `HD_ARCHIVES` 改为 R2 公开 URL，
   前端其他代码无需改动。`probeHdTiles()` 的健康检查逻辑自动沿用。
6. **验证**：浏览器开 /map 放大到最大级别，确认瓦片加载、点位对齐；
   用 curl 抽查若干坐标对照旧 CDN 内容。

## 注意事项

- **版本更新**：PMTiles 路径带版本号（v4），GTAVIMap 发新版（v5+）时需更新 `HD_ARCHIVES`。
  自托管时更新方法：重新下载并覆盖上传两个 PMTiles 文件。
- **R2 支持 Range**：pmtiles 依赖 HTTP Range 请求，R2 公开访问原生支持。
- **r2.dev 速率限制**：若多人同时用出现加载慢，迁移到自定义域名即可，无需改数据结构。
- **CI 非必需**：镜像操作一次性执行即可；瓦片不进 git（仓库体积不受影响），
  R2 里的副本本身就是“部署产物”，不依赖每次构建。
- **成本兜底**：可在 Cloudflare 后台给 R2 配用量告警；免费额度内不会产生费用。
