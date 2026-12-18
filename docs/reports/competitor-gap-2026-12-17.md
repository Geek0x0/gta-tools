# 竞品数据差集报告（2026-12-17）

## 证据与方法

竞品数字均为其公布值，未经复核；本报告只做数量级对比，不做点位级核对。

方法：

- 竞品数字来自小红书小工具分享海报与公开搜索。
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

| 工具 | 指标 | 竞品 | 我方 | 我方−竞品 | 覆盖率 | 结论 | 依据 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 雷奥奈达地图 | 保险箱（处） | 407 | 373 | — | — | 无法复现 | GTAVIMap 原始 374 处，其中 1 处标记 hidden，导入规则会过滤该点；leonidapedia 原始对象含室内复用，竞品公布值无法复现，不做缺口解读。 |
| 雷奥奈达地图 | 密码门（处） | 27 | 11 | — | — | 无法复现 | 现有公开源数量低于竞品；atlasgta6 的 13 个 door code 为编辑整理，竞品公布值无法复现。 |
| 雷奥奈达地图 | 收藏卡（张） | 480 | 482 | 2 | 100.4% | 一致 | 双方收藏卡按同一套卡口径统计；仅比较数量，未做点位级核对。 |
| 雷奥奈达地图 | 飞车特技（处） | 130 | 130 | 0 | 100.0% | 一致 | 双方原生特技数量一致；未做点位级核对。特技组还包含跳伞、穿桥和侧飞，不与该行混算。 |
| 雷奥奈达地图 | 已探索总量（处） | 5,304 | 2,890 | — | — | 口径不同 | 竞品是精选寻宝集；我方已定义 treasureCategories 并可追踪，5,304 本身无法复现。 |

## 规模口径候选

| 指标 | 口径 | 数量 |
| --- | --- | --- |
| 已探索总量（处） | 可追踪点位 | 2,890 |
| 已探索总量（处） | 寻宝集（当前定义） | 996 |
| 已探索总量（处） | 全部点位 | 20,342 |

## 功能差集

| 功能 | 工具 | 状态 | 依据 |
| --- | --- | --- | --- |
| 白金 35 项清单 | 雷奥奈达地图 | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b0f98f2fae1a500152444a1 |
| 白金 35 项清单 | RUSH GAMES | 无 | 海报未展示此功能；仅表示海报可见范围，未做小工具内逐项核验。 |
| 全站搜索 | 雷奥奈达地图 | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b0f98f2fae1a500152444a1 |
| 全站搜索 | RUSH GAMES | 无 | 海报未展示此功能；仅表示海报可见范围，未做小工具内逐项核验。 |
| 寻宝直达 | 雷奥奈达地图 | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b0f98f2fae1a500152444a1 |
| 寻宝直达 | RUSH GAMES | 部分 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b09575088c18f00156e02c3 |
| 地图页进度 | 雷奥奈达地图 | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b0f98f2fae1a500152444a1 |
| 地图页进度 | RUSH GAMES | 部分 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b09575088c18f00156e02c3 |
| 进度码备份 | 雷奥奈达地图 | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b0f98f2fae1a500152444a1 |
| 进度码备份 | RUSH GAMES | 无 | 海报未展示此功能；仅表示海报可见范围，未做小工具内逐项核验。 |
| 分享给朋友 | 雷奥奈达地图 | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b0f98f2fae1a500152444a1 |
| 分享给朋友 | RUSH GAMES | 无 | 海报未展示此功能；仅表示海报可见范围，未做小工具内逐项核验。 |
| 更新记录 | 雷奥奈达地图 | 无 | 海报未展示此功能；仅表示海报可见范围，未做小工具内逐项核验。 |
| 更新记录 | RUSH GAMES | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b09575088c18f00156e02c3 |
| 车辆获取攻略 | 雷奥奈达地图 | 无 | 海报未展示此功能；仅表示海报可见范围，未做小工具内逐项核验。 |
| 车辆获取攻略 | RUSH GAMES | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b09575088c18f00156e02c3 |
| 武器获取攻略 | 雷奥奈达地图 | 无 | 海报未展示此功能；仅表示海报可见范围，未做小工具内逐项核验。 |
| 武器获取攻略 | RUSH GAMES | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b09575088c18f00156e02c3 |
| 手机助手/PWA | 雷奥奈达地图 | 无 | 海报未展示此功能；仅表示海报可见范围，未做小工具内逐项核验。 |
| 手机助手/PWA | RUSH GAMES | 有 | https://www.xiaohongshu.com/s/posterbackup?deeplink=xhsdiscover%3A%2F%2FminiTool%2F6b09575088c18f00156e02c3 |

## 字段缺口

- 保险箱密码：密码写在 d 描述文本里（如“保险箱密码：8046”），没有独立 code 字段。
- 保险箱类型：没有 keypad/keylock/reinforced 与室内外类型字段。
- 保险箱与密码门已可追踪并纳入寻宝集：密码仍写在描述文本里。
- 套卡分套完成度：现有数据按收藏卡套分类，没有按套的完成度聚合。
- 更新记录：站点没有 changelog 页面。

## 可取证改进

任何导入前需人工复核，且不得直接复制竞品数据。

- 保险箱 407：不导入竞品数；以 GTAVIMap 原始数据及导入规则为权威，差异保持 unreproducible。（来源：scripts/spec/gtavimap-snapshot.json；gtadb；许可/权限：GTAVIMap 仅使用已提交快照并复核导入规则；如改用 gtadb，须遵循 CC BY 4.0 并署名、保留许可。）
- 密码门 27：atlasgta6 的 13 个 door code 可做人工核对素材，核对后再决定是否补录。（来源：atlasgta6；许可/权限：编辑整理来源，仅供人工核对；确认授权并按要求署名后才可另立导入设计。）
- 保险箱 341/317：gta6info 341、gtasixmap 317 仅作交叉参考，低于现有权威源。（来源：gta6info, gtasixmap；许可/权限：gta6info 未声明许可，仅作参考，不得复制；gtasixmap 也需先确认许可。）
- 寻宝总量 5,304：已定义寻宝集（treasureCategories），后续只需扩展类别范围。（来源：public/data/progress-index.json；许可/权限：仅使用我方已提交快照定义口径；竞品公布值不是可导入数据。）
- 缺失功能：白金清单、全站搜索、武器获取、套卡完成度另立 P1/P2 设计。（来源：scripts/spec/competitor-benchmarks.json；docs/reports/competitor-gap-2026-12-17.md；许可/权限：功能设计只作参考；引用官方文本时遵守其使用条款并注明出处，不复制竞品文案。）

## 复现

- `npm run bench`
- places snapshot 2026-12-16, progress snapshot 2026-12-16
