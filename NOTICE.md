# NOTICE

GTA Tools 是 GTA6（Leonida）非官方粉丝项目，与 Rockstar Games、Take-Two Interactive 及其关联公司无隶属、赞助或背书关系。GTA、Grand Theft Auto、Rockstar Games 及相关名称、地图影像与游戏素材的权利归其各自所有者（Rockstar Games / Take-Two Interactive）所有。

本仓库代码以 MIT 许可发布，见 [LICENSE](LICENSE)。**第三方数据与素材不在此 MIT 许可范围内**（third-party data and assets are not covered by the MIT License），其版权与许可归各来源所有，使用/再分发时须遵守对应条款。

## 静态数据与可选在线内容

本项目的署名边界分两类：

1. **静态数据（static data，随仓库提交）**：`public/data/*.json` 与 `scripts/spec` 下的 spec 由已提交的静态目录、帮派、载具、物品、剧情等数据构建，来源见下表。这些内容不依赖任何在线服务即可浏览。
2. **可选在线内容（optional online content，运行时获取）**：`worker/index.ts` 代理 vice.city 的 API，用于可选的在线图片、角色与帮派索引；需要 `VICE_CITY_API_KEY`，未配置或上游不可用时返回结构化错误，不影响静态内容。此类内容只有在用户触发在线功能时才会获取，且不被本仓库打包。

## 来源与署名

| 来源 | 用途 | 许可 / 说明 |
|---|---|---|
| [LeonidaPedia](https://leonidapedia.wiki/downloads/) | 静态目录、载具、武器、动物、帮派、剧情、文本与图片数据（含固定快照归档） | 按其发布条款使用；本项目仅作粉丝展示与署名 |
| [GTAVIMap by jeanropke](https://jeanropke.github.io/GTAVIMap/) | 地图点位数据；高清底图瓦片/PMTiles 归档来自其 CDN | 点位数据为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)；地图影像版权归 Rockstar Games，GTAVIMap 仅为使用方 |
| [vi-data](https://github.com/ragetools/vi-data) | 服装颜色色板（swatches） | 按其仓库许可使用；构建时按固定 commit 与 sha256 校验 |
| [GTA6Help](https://gta6help.com) | 手表与服装图片 | 按其站点条款使用，仅作展示与署名 |
| [GTA Wardrobe](https://gtawardrobe.com) | 手表、理发与纹身图片 | 按其站点条款使用，仅作展示与署名 |
| [vice.city](https://vice.city) | **可选**在线图片与角色/帮派索引（online images and character index） | 通过 Worker 代理访问，需 API Key；不随仓库分发 |
| [gta-6-map.com](https://gta-6-map.com) | **精选载具点位**（curated vehicle locations） | 手工整理的少量点位；逐条来源记录在 spec 中，见下文 |

### 精选载具点位的来源与溯源

`scripts/spec/vehicle-locations.json` 保存人工整理的精选载具点位（curated vehicle locations）。每个条目的 `source` 字段记录其来源 URL，例如 Tsunami Zorrusso 条目指向 [gta-6-map.com](https://gta-6-map.com/place/granforma-tsunami-zorrusso)。这些点位的来源与溯源以 spec 中的 `source` 字段为准；`npm run data` 导入时保留该 spec 输入，坐标与描述由人工维护。再分发这些点位前请核对 gta-6-map.com 的使用条款。

## 免责声明

本项目不提供游戏本体或破解内容，所有游戏名称、影像与素材版权归 Rockstar Games / Take-Two Interactive 所有。若相关权利人认为本项目的某项内容不当，请通过仓库 issue 联系，我们会及时处理。
