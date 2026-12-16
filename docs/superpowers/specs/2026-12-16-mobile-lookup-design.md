# 手机端查阅 / 勾选优化设计

## 意图

目标用户是“边玩边在手机查”的玩家：在手机上看地图点位、路书或图鉴详情时，用一只手快速完成查看、复制密码、标记已找到 / 已拥有、跳到地图。

当前手机端的主要摩擦：

- 地图点卡整张卡片一起滚动，复制密码和“标记为已找到”会被正文推到下面，必须滚到底才能操作。
- 路书模式下点“标记为已找到”后，卡片停在已找到的点，不会自动到下一处。
- 地图搜索藏在筛选面板里，手机上要先点筛选再搜索。
- 图鉴详情是底部 Sheet，地图链接和“已拥有”在内容末尾，要滚到底才能点；多款式条目的“已拥有”是逐款式的，底部没有统一入口。

## 目标

1. 地图点卡的操作按钮固定在底部，正文独立滚动；手机和桌面都成立。
2. 路书模式下，点“标记为已找到”后自动聚焦下一处未找到点位；最后一个点完成后关闭卡片。
3. 手机地图顶部常驻搜索框，输入后下拉显示结果，选中后定位并清空；桌面继续使用左侧筛选面板搜索。
4. 图鉴详情底部固定操作栏：服饰 / 手表有“已拥有”和地图定位，载具 / 武器 / 动物有地图定位（有目标时）；桌面详情侧栏也固定底栏。
5. 复用现有 `MapTargetLink` 和 `?place=` / `?points=` / `?cat=` 能力，不重复实现匹配逻辑。

## 非目标

- 不修改 `scripts/import-data.ts`，不重新生成 `public/data/*.json`。
- 不给载具、武器、动物新增“已拥有”状态或筛选；本次只在已有 `owned` 语义的服饰 / 手表详情固定“已拥有”。
- 不修改路线算法、`buildRoute`、路书剩余数量 / 公里数计算。
- 不修改图鉴跳地图的匹配规则、地图集合模式（`?points=` / `?cat=`）行为、集合条样式。
- 不修改收集页列表、攻略页、更多页。
- 不增加手势关闭 Sheet、PWA、跨设备同步、全局搜索。
- 不引入新依赖。

## 反目标

- 不复制两份地图搜索匹配逻辑。
- 不把固定操作栏做成嵌套滚动陷阱：操作栏必须始终可点，正文滚动不能带动它。
- 不破坏桌面布局：桌面仍使用左侧筛选面板，详情侧栏仍可滚动且底栏固定。
- 不为没有地图目标的条目显示空的地图按钮。
- 不改变现有 localStorage 的 key、版本和 `owned` / `found` 数据格式。

## 约束

- 技术栈：Vite + React 19 + react-router 7 + Leaflet + TypeScript，vitest 为 node 环境，没有 DOM / 组件测试设施。
- 断点：手机 `< 900px`；桌面详情侧栏 `>= 1100px`，`900px–1099px` 的详情仍走底部 Sheet。
- 地图页 `map-wrap` 在底部导航之上，导航自己处理安全区；点卡不需要再叠加 `safe-area-inset-bottom`。图鉴 Sheet 是覆盖全屏的 fixed 浮层，底栏需要处理安全区。
- 现有地图点卡定位：桌面 `bottom: 12px` / 带路线或集合条时 `bottom: 68px`；手机普通 `bottom: 28px`、`max-height: 60%`，带路线或集合条时 `bottom: 96px`。样式修改不能覆盖这些定位。
- 现有 `Sheet` 是整体滚动容器，同时被筛选面板、地图筛选和详情共用；只有详情需要固定底栏，其他 Sheet 行为不能变。
- 地图集合模式与路线模式互斥，优先级 `route > place > points > cat`；顶部搜索在路线 / 集合模式下只应匹配当前模式可见的目标。

## 方案对比

1. **共享基础件 + 局部重构（采用）**：抽出搜索纯函数；点卡改成 flex 三段；`Sheet` / `TabLayout` 增加可选底栏槽位；地图页负责路书自动前进。改动集中在 `MapPage`、`CatalogPage`、`CatalogTabs`、`ui.tsx`、`styles.css` 和少量 lib / 测试。结构清晰，iOS 安全区和滚动行为可控。
2. **CSS sticky + 搜索逻辑复制**：用 `position: sticky` 把按钮固定在现有滚动容器里，地图搜索组件复制一份匹配逻辑，`stopIdx` 继续独立维护。改动小，但嵌套滚动和 iOS 安全区容易出问题，搜索逻辑重复，不推荐。
3. **统一所有图鉴详情底栏**：在方案 1 基础上把“已拥有”扩展到载具、武器、动物详情。更一致，但范围变大，需要新增拥有状态交互和测试；本次不做。

## 详细设计

### 1. 地图点卡固定操作栏

**结构**

`PointCard` 改成三段式 flex 卡片：

- 外层 `.point-card`：`display: flex; flex-direction: column; overflow: hidden;`，保留现有 `max-height` 和定位。
- 顶部：`sheet-handle`（手机显示）和绝对定位的 `CloseButton`。
- 正文 `.pc-scroll`：`flex: 1; min-height: 0; overflow-y: auto;`，包含 `pc-top`、标题、英文名、`pc-body`。正文滚动条只出现在这里。
- 底部 `.pc-actions`：`flex: none;`，包含复制密码和已找到按钮；有顶部边框，与正文视觉分隔。

按钮规则：

- 有密码时显示复制按钮：文案仍为 `复制密码` / `已复制`，行为不变。
- 点位可追踪时显示已找到切换按钮：文案仍为 `标记为已找到` / `已找到`，带 `aria-pressed`，样式 `primary` / `found-btn` 不变。
- 两个按钮同时存在时并排一行，各占一半；只有一个时占满整行。按钮 `min-height: 44px`，`margin-top: 0`，去掉现有 `.btn.wide` 的额外上边距。
- 没有任何操作时（不可追踪且无密码）不渲染 `.pc-actions`，正文占满卡片。
- 手机端 `.point-card` 保持现有底部定位和 `max-height: 60%`；不额外加安全区 padding。正文和底栏的内边距分开，避免底栏遮住正文最后一行。
- 桌面端点卡同样固定底栏，宽度和定位不变。

### 2. 路书自动前进

`MapView` 不再维护独立的 `stopIdx` state 和 `useEffect(() => setStopIdx(-1), [stops])`：

- 派生 `const stopIdx = selectedKey ? stops.indexOf(selectedKey) : -1;`。
- `goStop(i)` 只调用 `focusPoint(pointByKey.get(stops[i])!)`，由 `selectedKey` 自然决定当前序号。
- 路书条按钮禁用逻辑：无点位时都禁用；`stopIdx <= 0` 时“上一个”禁用；`stopIdx >= stops.length - 1` 时“下一个”禁用。`stopIdx === -1` 时“下一个”可点，跳到第 0 个点。

已找到切换统一由 `MapView` 提供处理函数，传给 `PointCard`：

- 普通地图 / 集合模式：只调用 `toggleFound(point.k)`，不自动跳转。
- 路书模式，且当前点位在 `stops` 中、当前是未找到状态：
  1. 在切换前算出 `next = stops.find((k) => k !== point.k)`（即旧路线顺序中除当前点外的第一个点，和重新计算后的路线起点一致）。
  2. 调用 `toggleFound(point.k)`。
  3. 如果存在 `next`，调用 `focusPoint(pointByKey.get(next)!)`，点卡切换到下一个点并飞过去。
  4. 如果不存在 `next`（最后一个点），调用 `setSelectedKey(null)` 关闭点卡；路书条保留并显示剩余 0 处。
- 路书模式下取消“已找到”不自动跳转；非路书模式始终不自动跳转。
- 点卡不再直接调用 `toggleFound`，改由父级回调处理；点卡仍用 `useProgress` 读取当前 `found` 状态渲染按钮。

### 3. 手机地图顶部常驻搜索

**纯函数**

新增 `src/lib/placeSearch.ts`：

```ts
export function searchPlaces(
  points: PlacePoint[],
  index: PlaceIndex,
  query: string,
  limit = 30,
): PlacePoint[]
```

- 匹配字段与现有筛选面板一致：点位名 `n`、英文名 `e`、所属分类中文名 `zh`、英文名 `en`。
- 查询去首尾空白并转小写；空查询返回空数组。
- 按传入 `points` 的顺序返回前 `limit` 个匹配项。
- 新增 `src/lib/placeSearch.test.ts`，覆盖空查询、中文名、英文名、分类名、大小写、空白、数量上限。

**搜索范围**

`MapView` 计算当前模式的候选点集合，传给顶部搜索和 `FilterPanel`：

- 普通地图：`places.points`（保持现有筛选面板“可搜全部点位并自动开启分类”的行为）。
- 路书模式：`routeCat` 分类下的点位；如果开了“隐藏已找到”，排除已找到点位（与地图当前可见范围一致）。
- 集合模式：`collection.points`。

`FilterPanel` 改为调用 `searchPlaces`，并使用 `MapView` 传入的候选点集合；桌面和手机筛选面板的搜索行为保持一致。普通模式下视觉和行为不变。

**界面**

新增移动端地图搜索组件（`MapPage.tsx` 内部或独立组件均可）：

- 只在 `!wide`（`< 900px`）渲染；桌面继续使用左侧 `FilterPanel` 里的搜索。
- 位置：地图顶部，`top: 12px; left: 12px; right: 64px;`，右侧留出筛选按钮的 40px 宽度和间距。筛选按钮仍在 `top: 12px; right: 12px`。
- 搜索框高 40px，复用 `.search` / `.search-icon` / `.input` 视觉；placeholder `搜索点位或分类`，带 `aria-label="搜索点位"`。
- 有输入时在搜索框下方显示结果面板，最大高度约 `50dvh`，可滚动，层级高于快捷图层条和地图控件；每行复用 `.row-btn` 风格，显示点位名、英文名（按现有 `showEn` 规则）和分类名；无结果显示 `无结果`。
- 选中结果：调用 `focusPoint(point)`，清空输入并收起结果面板。
- 输入清空后收起结果面板；结果面板不改变地图筛选 / 图层状态。
- 手机端快捷图层条 `.quick` 在搜索框存在时下移到 `top: 60px`，仍然右侧避开筛选按钮；桌面 `.quick` 保持 `top: 12px`。结果面板展开时覆盖在快捷图层条上方是预期行为。
- 搜索框在路书 / 集合模式下仍然显示；切换模式后结果按新的候选点范围重新计算。

### 4. 图鉴详情固定底部操作栏

**通用组件**

- `Sheet` 增加可选 `footer?: ReactNode`：
  - 不传 `footer` 时保持现有整体滚动行为，筛选 Sheet、地图筛选 Sheet 不受影响。
  - 传入 `footer` 时，Sheet 变成 flex 纵向容器、自身不滚动：正文在可滚动区域（`flex: 1; min-height: 0; overflow-y: auto`），底栏固定（`flex: none`），底栏带顶部边框并处理 `env(safe-area-inset-bottom)`。关闭按钮仍固定在右上角。
- `TabLayout` 的 `detail` 增加 `actions?: ReactNode`：
  - 桌面详情侧栏（`>= 1100px`）：详情正文放在独立滚动区，`actions` 固定在侧栏底部；关闭按钮仍绝对定位在右上。
  - 手机 / 平板 Sheet（`< 1100px`）：把 `actions` 作为 `Sheet` 的 `footer`，正文滚动、底栏固定。
  - 没有 `actions` 或 `actions` 为空时不渲染底栏，布局退回普通详情。
- 底栏通用样式：横向 flex，`gap: 8px`；按钮 `flex: 1 1 0; min-width: 0; min-height: 44px; margin-top: 0;`；覆盖 `.btn.wide` 的默认上边距；确保 320px 宽度下两个按钮不溢出（必要时减小水平 padding / 字号）。

**各图鉴详情**

- **服饰 / 手表（`ClothingTab` / `ClothingDetail`）**
  - 从 `ClothingDetail` 正文移除底部 `MapTargetLink`，改由 `ClothingTab` 传入 `detail.actions`。
  - 底栏左侧：`MapTargetLink`（目标存在时显示；文案沿用现有“地图定位” / “查看 N 个点位”规则）。
  - 底栏右侧：已拥有按钮。
    - 单款式（`item.v.length === 1`）：点击切换该款式；未拥有时文案 `标记为已拥有`、`primary` 样式；已拥有时 `已拥有`、`found-btn` 样式、带勾图标和 `aria-pressed`。
    - 多款式（`item.v.length > 1`）：按钮统计全部款式（不按颜色筛选改变）。`ownedCount === item.v.length` 时文案 `全部已拥有`、`found-btn` 样式、`aria-pressed`，点击清除全部款式；否则文案 `标记全部已拥有`、`primary` 样式，点击只给未拥有的款式标记，不取消已拥有的款式。
    - 行内每款的 `OwnedToggle` 保留不变，用户仍可单独勾选。
  - 多款式批量更新使用 store 新增的批量函数（如 `setOwnedMany(ids, on)`），只提交一次状态并写一次 localStorage，避免 82 个款式循环触发多次渲染。新增 store 测试覆盖批量标记、批量取消、不重复、不改变其他 owned 项。
- **载具详情（`VehiclesTab`）**
  - 从 `MediaDetail` 正文移除 `MapTargetLink`，目标存在时放到 `detail.actions`；无目标时不显示底栏。
  - 不显示已拥有按钮。
- **武器详情（`WeaponsTab`）**
  - `MapTargetLink`（`查看武器商店`）移到 `detail.actions`；正文保留评分。
  - 不显示已拥有按钮。
- **动物详情（`AnimalsTab`）**
  - `MapTargetLink` 移到 `detail.actions`；目标为空（无地图数据）时不显示底栏。
  - 不显示已拥有按钮。
- **服装店 Tab / 美容美发 / 纹身**
  - 没有详情面板，列表里的现有定位链接保持不变。

## 技术落点

- `src/lib/placeSearch.ts`、`src/lib/placeSearch.test.ts`：搜索纯函数和测试。
- `src/lib/store.ts`、`src/lib/store.test.ts`：批量设置 owned 的函数和测试。
- `src/pages/MapPage.tsx`：点卡结构、路书自动前进、`stopIdx` 派生、顶部搜索组件、候选点范围、`FilterPanel` 搜索改用纯函数。
- `src/pages/CatalogPage.tsx`：服饰 / 手表详情底栏 actions、多款式全部标记逻辑。
- `src/pages/CatalogTabs.tsx`：载具 / 武器 / 动物详情底栏 actions。
- `src/components/ui.tsx`：`Sheet` footer 槽、`TabLayout` detail actions 槽。
- `src/styles.css`：点卡 flex 布局与固定操作栏、移动端地图搜索框与结果面板、快捷图层下移、Sheet / 详情底栏样式。

## 验收

- 手机和桌面点卡：正文可独立滚动，复制密码 / 已找到按钮始终可见可点；无操作时不出现空底栏。
- 路书模式：标记当前点为已找到后自动聚焦下一处；取消标记不跳；最后一个点标记后关闭点卡，路书条显示剩余 0；上一个 / 下一个按钮状态正确。
- 手机地图：顶部搜索框常驻，筛选按钮和快捷图层不重叠；搜索结果选中后定位、清空并收起；普通 / 路书 / 集合模式的搜索范围符合设计；桌面左侧面板搜索保持可用。
- 图鉴手机 Sheet：正文滚动时底栏固定；单款已拥有切换正确；多款全部标记 / 全部取消正确且保留行内单独勾选；有地图目标时地图链接在底栏，无目标时不显示空按钮。
- 图鉴桌面详情侧栏（`>= 1100px`）：正文滚动、底栏固定，行为与手机一致。
- 载具 / 武器 / 动物详情地图链接在底栏；美容美发 / 纹身 / 服装店列表无回归。
- `npm test`、`npm run build` 通过。

## 留给实现者

- 顶部搜索组件拆成独立文件还是 `MapPage.tsx` 内部组件；结果面板具体类名。
- `Sheet` / `TabLayout` 正文与底栏的 DOM 包装类名和具体 CSS 实现细节。
- 服饰底栏按钮文案的最终换行 / 字距微调（保证 320px 宽不溢出）。
- 测试夹具的组织方式与具体断言。
