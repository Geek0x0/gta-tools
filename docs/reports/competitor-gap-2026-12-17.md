# 竞品数据差集报告（2026-12-17）

## 证据与方法

方法：

- 竞品数字来自小红书小工具分享海报与公开搜索，只做数量级对比。
- 我方数字来自 public/data/places.json 与 progress-index.json 的已提交快照。

限制：

- 小红书小工具是 App 内离线包，Web 端无法加载，未做解包或抓包。
- 407 个保险箱、27 个密码门没有可复现的公开来源。
- 数字会随游戏版本和竞品更新变化，复现以 collectedAt 为准。

证据：

- 雷奥奈达地图：https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b0f98f2fae1a500152444a1
- 雷奥奈达地图：https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b09575088c18f00156e02c3
- RUSH GAMES：https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b09575088c18f00156e02c3

## 计数差集

| 工具 | 指标 | 竞品 | 我方 | 差 | 结论 | 依据 |
| --- | --- | --- | --- | --- | --- | --- |
| 雷奥奈达地图 | 保险箱（处） | 407 | 373 | — | 无法复现 | 固定快照 GTAVIMap 374，leonidapedia 原始对象 771 含室内复用；407 无法复现，不做缺 34 解读。 |
| 雷奥奈达地图 | 密码门（处） | 27 | 11 | — | 无法复现 | 公开源最高 11；另有 13 个 door code 为编辑整理，27 无法复现。 |
| 雷奥奈达地图 | 收藏卡（张） | 480 | 482 | 2 | 一致 | 18 套共 482 个点位，比竞品多 2，属同一口径。 |
| 雷奥奈达地图 | 飞车特技（处） | 130 | 130 | 0 | 一致 | 原生特技点完全一致；397 为含跳伞/穿桥/侧飞的特技组总量。 |
| 雷奥奈达地图 | 已探索总量（处） | 5,304 | 2,506 | — | 口径不同 | 竞品是精选寻宝集；我方需先定义集合并统计，5,304 本身无法复现。 |

## 规模口径候选

| 指标 | 口径 | 数量 |
| --- | --- | --- |
| 已探索总量（处） | 可追踪点位 | 2,506 |
| 已探索总量（处） | 卡+特技+保险箱+密码门 | 996 |
| 已探索总量（处） | 全部点位 | 20,342 |

## 功能差集

| 功能 | 雷奥奈达地图 | RUSH GAMES |
| --- | --- | --- |
| 白金 35 项清单 | 有 | 无 |
| 全站搜索 | 有 | 无 |
| 寻宝直达 | 有 | 部分 |
| 地图页进度 | 有 | 部分 |
| 进度码备份 | 有 | 无 |
| 分享给朋友 | 有 | 无 |
| 更新记录 | 无 | 有 |
| 车辆获取攻略 | 无 | 有 |
| 武器获取攻略 | 无 | 有 |
| 手机助手/PWA | 无 | 有 |

## 字段缺口

- 保险箱密码：密码写在 d 描述文本里（如“保险箱密码：8046”），没有独立 code 字段。
- 保险箱类型：没有 keypad/keylock/reinforced 与室内外类型字段。
- 保险箱与密码门不可追踪：两类点位 track=false，用户无法勾选，也不计入可追踪进度。
- 套卡分套完成度：只有 18 个分类计数，没有按套的完成度聚合。
- 更新记录：站点没有 changelog 页面。

## 可取证改进

- 保险箱 407：不导入竞品数；以 GTAVIMap 373/374 为权威，差异保持 unreproducible。（来源：scripts/spec/gtavimap-snapshot.json）
- 密码门 27：atlasgta6 的 13 个 door code 可做人工核对素材，核对后再决定是否补录。（来源：atlasgta6）
- 保险箱 341/317：gta6info 341、gtasixmap 317 仅作交叉参考，低于现有权威源。（来源：gta6info, gtasixmap）
- 寻宝总量 5,304：先定义可追踪寻宝集（可追踪 2,506 或四类合计 996），再单独设计统计口径。（来源：public/data/progress-index.json）
- 缺失功能：白金清单、全站搜索、武器获取、套卡完成度另立 P1/P2 设计。（来源：docs/superpowers/specs/2026-12-17-competitor-benchmark-design.md）

## 复现

- `npm run bench`
- places snapshot 2026-12-16, progress snapshot 2026-12-16
