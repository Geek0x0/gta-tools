# 手机端查阅 / 勾选优化实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让手机端地图点卡、路书、地图搜索和图鉴详情的常用操作固定可达，减少滚动和误触。

**Architecture:** 抽出纯函数 `searchPlaces` / `mapSearchCandidates` 统一地图搜索与候选范围；点卡改成 flex 三段并固定操作栏；路书用派生 `stopIdx` 和 `nextRouteStop` 自动前进；`Sheet` / `TabLayout` 增加可选底栏槽位，图鉴详情把地图链接和批量已拥有按钮放进底栏。

**Tech Stack:** React 19, React Router 7, TypeScript, Vite, Leaflet, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-mobile-lookup-design.md`

## Global Constraints

- 不运行或修改 `scripts/import-data.ts`，不修改 `public/data/*`。
- 不新增依赖；界面文案使用中文。
- 不改变 localStorage key `gta-tools:v1`、版本 1 和 `owned` / `found` 数据格式。
- 不改变路线算法、图鉴跳地图匹配规则、地图集合模式行为。
- 不改收集页、攻略页、更多页；不给载具 / 武器 / 动物增加“已拥有”。
- 保持现有 `?place=`、`?route=`、`?points=`、`?cat=` 行为；桌面筛选面板和桌面详情侧栏行为不回归。
- 每个任务结束运行相关测试或 `npm run build`；最终必须通过 `npm test` 和 `npm run build`。

## Review Focus

- 空查询、仅空白查询、大小写、中英文名和分类名匹配、结果上限；Task 1 测试覆盖。
- 普通 / 路书 / 集合模式搜索候选范围，以及路书 + 隐藏已找到的过滤；Task 1 测试覆盖。
- 批量标记 / 取消 owned 不重复、保留其他 owned、不影响 found；Task 2 测试覆盖。
- 路书自动前进在最后一点、空路线、当前点不在 stops 时的返回值；Task 4 测试覆盖。
- 路线重建后 `stopIdx` 由 `selectedKey` 派生，取消已找到不触发自动跳转；Task 4 手动验证，路由顺序纯逻辑由 Task 4 测试覆盖。

---

### Task 1: 地图搜索纯函数与候选范围

**Files:**
- Create: `src/lib/placeSearch.ts`
- Create: `src/lib/placeSearch.test.ts`

**Interfaces:**
- Consumes: `PlacePoint`, `PlacesData` from `src/data/types.ts`; `PlaceIndex` from `src/lib/places.ts`.
- Produces:
  - `searchPlaces(points: PlacePoint[], index: PlaceIndex, query: string, limit = 30): PlacePoint[]`
  - `mapSearchCandidates(places: PlacesData, index: PlaceIndex, routeCat: string | null, collectionPoints: PlacePoint[] | null, hideFound: boolean, found: Set<string>): PlacePoint[]`

- [ ] **Step 1: 写失败测试**

Create `src/lib/placeSearch.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { PlacePoint, PlacesData } from "../data/types";
import type { PlaceIndex } from "./places";
import { mapSearchCandidates, searchPlaces } from "./placeSearch";

const pt = (k: string, c: string, n: string, e?: string): PlacePoint => ({ k, c, n, e, x: 0, y: 0, s: "gtavimap" });
const p1 = pt("p1", "cat1", "保险箱", "Safe");
const p2 = pt("p2", "cat2", "特技跳跃", "Stunt Jump");
const p3 = pt("p3", "cat2", "另一处特技", "Another Stunt");
const index: PlaceIndex = {
  pointByKey: new Map([p1, p2, p3].map((p) => [p.k, p])),
  pointsByCat: new Map([["cat1", [p1]], ["cat2", [p2, p3]]]),
  catMeta: new Map([
    ["cat1", { zh: "保险箱", en: "Safes", color: "#fff", track: true, groupId: "g" }],
    ["cat2", { zh: "特技", en: "Stunts", color: "#fff", track: true, groupId: "g" }],
  ]),
  trackableByCat: new Map(),
};
const places: PlacesData = { snapshot: "2026-12-16", groups: [], points: [p1, p2, p3] };

describe("searchPlaces", () => {
  it("returns nothing for empty or whitespace queries", () => {
    expect(searchPlaces(places.points, index, "")).toEqual([]);
    expect(searchPlaces(places.points, index, "   ")).toEqual([]);
  });

  it("matches Chinese and English point names and category names case-insensitively", () => {
    expect(searchPlaces(places.points, index, "保险箱").map((p) => p.k)).toEqual(["p1"]);
    expect(searchPlaces(places.points, index, "  SAFE ").map((p) => p.k)).toEqual(["p1"]);
    expect(searchPlaces(places.points, index, "stunts").map((p) => p.k)).toEqual(["p2", "p3"]);
    expect(searchPlaces(places.points, index, "特技").map((p) => p.k)).toEqual(["p2", "p3"]);
  });

  it("preserves candidate order, respects limit and only searches the passed points", () => {
    expect(searchPlaces([p3, p2], index, "stunt").map((p) => p.k)).toEqual(["p3", "p2"]);
    expect(searchPlaces([p2], index, "保险箱")).toEqual([]);
    const many = Array.from({ length: 35 }, (_, i) => pt(`m${i}`, "cat1", `目标 ${i}`));
    expect(searchPlaces(many, index, "目标")).toHaveLength(30);
    expect(searchPlaces(many, index, "目标", 2)).toHaveLength(2);
  });
});

describe("mapSearchCandidates", () => {
  it("uses all points normally, category points in route mode, and collection points in collection mode", () => {
    expect(mapSearchCandidates(places, index, null, null, true, new Set(["p1"])).map((p) => p.k)).toEqual(["p1", "p2", "p3"]);
    expect(mapSearchCandidates(places, index, "cat2", null, false, new Set(["p2"])).map((p) => p.k)).toEqual(["p2", "p3"]);
    expect(mapSearchCandidates(places, index, "cat2", null, true, new Set(["p2"])).map((p) => p.k)).toEqual(["p3"]);
    expect(mapSearchCandidates(places, index, "cat2", [p1], true, new Set(["p1"])).map((p) => p.k)).toEqual(["p1"]);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/lib/placeSearch.test.ts`
Expected: FAIL，提示找不到 `./placeSearch`。

- [ ] **Step 3: 实现 `src/lib/placeSearch.ts`**

```ts
import type { PlacePoint, PlacesData } from "../data/types";
import type { PlaceIndex } from "./places";

export function searchPlaces(points: PlacePoint[], index: PlaceIndex, query: string, limit = 30): PlacePoint[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: PlacePoint[] = [];
  for (const p of points) {
    const meta = index.catMeta.get(p.c);
    const hay = `${p.n}\n${p.e ?? ""}\n${meta?.zh ?? ""}\n${meta?.en ?? ""}`.toLowerCase();
    if (hay.includes(q)) {
      out.push(p);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export function mapSearchCandidates(
  places: PlacesData,
  index: PlaceIndex,
  routeCat: string | null,
  collectionPoints: PlacePoint[] | null,
  hideFound: boolean,
  found: Set<string>,
): PlacePoint[] {
  if (collectionPoints) return collectionPoints;
  if (routeCat) {
    const list = index.pointsByCat.get(routeCat) ?? [];
    return hideFound ? list.filter((p) => !found.has(p.k)) : list;
  }
  return places.points;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/lib/placeSearch.test.ts`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/lib/placeSearch.ts src/lib/placeSearch.test.ts
git commit -m "feat: add shared place search helpers"
```

---

### Task 2: 批量设置已拥有

**Files:**
- Modify: `src/lib/store.ts:57-59`
- Test: `src/lib/store.test.ts`

**Interfaces:**
- Consumes: existing `state`, `commit`.
- Produces: `setOwnedMany(ids: string[], on: boolean): void`

- [ ] **Step 1: 写失败测试**

在 `src/lib/store.test.ts` 顶部导入 `setOwnedMany`，并追加：

```ts
import { exportJson, importJson, reset, setOwnedMany, toggleFound, toggleOwned } from "./store";

describe("progress store bulk owned", () => {
  it("sets and clears many owned ids without duplicates and leaves found untouched", () => {
    reset();
    toggleFound("f1");
    toggleOwned("a");
    setOwnedMany(["a", "b", "b"], true);
    expect(exportJson()).toEqual({ app: "gta-tools", version: 1, found: ["f1"], owned: ["a", "b"] });
    setOwnedMany(["a", "c"], false);
    expect(exportJson().owned).toEqual(["b"]);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/lib/store.test.ts`
Expected: FAIL，`setOwnedMany` 未导出。

- [ ] **Step 3: 在 `src/lib/store.ts` 增加批量函数**

```ts
export function setOwnedMany(ids: string[], on: boolean): void {
  const next = new Set(state.owned);
  if (on) for (const id of ids) next.add(id);
  else for (const id of ids) next.delete(id);
  commit({ ...state, owned: [...next] });
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/lib/store.test.ts`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/lib/store.ts src/lib/store.test.ts
git commit -m "feat: add batch owned setter"
```

---

### Task 3: 地图点卡固定操作栏

**Files:**
- Modify: `src/pages/MapPage.tsx:558, 570-669`
- Modify: `src/styles.css:1559-1616`

**Interfaces:**
- Consumes: existing `PointCard` props.
- Produces: `PointCard` 新增 prop `onToggleFound: () => void`；外层 `.point-card` 固定，正文 `.pc-scroll` 滚动，底部 `.pc-actions` 固定。

- [ ] **Step 1: 修改 `PointCard` 结构**

在 `MapPage.tsx` 中：

- `PointCard` props 增加 `onToggleFound: () => void;`。
- 外层 `.point-card` 内依次放：`sheet-handle`、`CloseButton`、`.pc-scroll`（包裹 `pc-top`、`pc-title`、英文名、`.pc-body`）、可选 `.pc-actions`。
- 复制按钮和已找到按钮放进 `.pc-actions`；去掉按钮上的 `wide` 类，按钮类分别为 `btn` 和 `btn ${isFound ? "found-btn" : "primary"}`。
- 已找到按钮 `onClick={onToggleFound}`，不再直接调用 `toggleFound(point.k)`。
- 仅当 `codes.length > 0 || trackable` 时渲染 `.pc-actions`。
- `MapView` 渲染点卡处先传入临时回调：`<PointCard point={selected} meta={catMeta.get(selected.c)} onClose={() => setSelectedKey(null)} onToggleFound={() => toggleFound(selected.k)} />`。

- [ ] **Step 2: 修改点卡 CSS**

在 `src/styles.css` 中：

- `.point-card` 增加 `display: flex; flex-direction: column;`，把 `overflow-y: auto` 改成 `overflow: hidden`；保留现有定位、宽度、max-height、padding、背景、边框、圆角。
- 新增：

```css
.pc-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.pc-actions {
  flex: none;
  display: flex;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.pc-actions .btn {
  flex: 1 1 0;
  min-width: 0;
  min-height: 44px;
  margin-top: 0;
}
```

- 不改手机 `.point-card` 的 `left/right/bottom/max-height/padding-bottom/border-radius` 规则，也不加安全区 padding。

- [ ] **Step 3: 验证构建**

Run: `npm run build`
Expected: 通过，无 TypeScript 错误。

- [ ] **Step 4: Commit**

```bash
git add src/pages/MapPage.tsx src/styles.css
git commit -m "feat: pin map point card actions to bottom"
```

---

### Task 4: 路书自动前进与派生 stopIdx

**Files:**
- Modify: `src/lib/route.ts`
- Test: `src/lib/route.test.ts`
- Modify: `src/pages/MapPage.tsx:140, 193, 432-437, 558`

**Interfaces:**
- Consumes: `buildRoute`, `routeLength` in `src/lib/route.ts`; MapView 现有 `stops`, `routeCat`, `foundSet`, `pointByKey`, `focusPoint`, `toggleFound`.
- Produces: `nextRouteStop(stops: string[], currentKey: string): string | null`

- [ ] **Step 1: 写失败测试**

在 `src/lib/route.test.ts` 中导入 `nextRouteStop`，并追加：

```ts
import { buildRoute, nextRouteStop, routeLength } from "./route";

describe("nextRouteStop", () => {
  it("returns the first other stop, or null when no other stop remains", () => {
    expect(nextRouteStop(["a", "b", "c"], "a")).toBe("b");
    expect(nextRouteStop(["a", "b", "c"], "b")).toBe("a");
    expect(nextRouteStop(["a"], "a")).toBeNull();
    expect(nextRouteStop([], "a")).toBeNull();
    expect(nextRouteStop(["a", "b"], "missing")).toBe("a");
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/lib/route.test.ts`
Expected: FAIL，`nextRouteStop` 未导出。

- [ ] **Step 3: 实现 `nextRouteStop`**

在 `src/lib/route.ts` 末尾追加：

```ts
export function nextRouteStop(stops: string[], currentKey: string): string | null {
  return stops.find((k) => k !== currentKey) ?? null;
}
```

- [ ] **Step 4: 修改 `MapView` 自动前进**

在 `src/pages/MapPage.tsx` 中：

- 删除 `const [stopIdx, setStopIdx] = useState(-1);` 和 `useEffect(() => setStopIdx(-1), [stops]);`。
- 在 `stops` 定义后派生：`const stopIdx = selectedKey ? stops.indexOf(selectedKey) : -1;`。
- `goStop(i)` 只保留取点和 `focusPoint(p)`，删除 `setStopIdx(i)`。
- 增加处理函数：

```ts
function togglePointFound(p: PlacePoint): void {
  const isFound = foundSet.has(p.k);
  if (routeCat && !isFound && stops.includes(p.k)) {
    const next = nextRouteStop(stops, p.k);
    toggleFound(p.k);
    if (next) {
      const target = pointByKey.get(next);
      if (target) {
        focusPoint(target);
        return;
      }
    }
    setSelectedKey(null);
    return;
  }
  toggleFound(p.k);
}
```

- 从 `../lib/route` 导入 `nextRouteStop`。
- 点卡回调改为 `onToggleFound={() => togglePointFound(selected)}`。
- 路书条现有禁用条件保留：`stops.length === 0 || stopIdx <= 0` 与 `stops.length === 0 || stopIdx >= stops.length - 1`。

- [ ] **Step 5: 运行测试和构建**

Run: `npx vitest run src/lib/route.test.ts && npm run build`
Expected: PASS，构建通过。

- [ ] **Step 6: Commit**

```bash
git add src/lib/route.ts src/lib/route.test.ts src/pages/MapPage.tsx
git commit -m "feat: advance route to next stop when marking found"
```

---

### Task 5: 手机地图顶部常驻搜索

**Files:**
- Modify: `src/pages/MapPage.tsx`（import、`MapView`、新增 `MapSearch`、`FilterPanel`）
- Modify: `src/styles.css`（`.map-search`、`.map-search-results`、移动端 `.quick`）

**Interfaces:**
- Consumes: Task 1 的 `searchPlaces`, `mapSearchCandidates`; `PlaceIndex`, `PlacePoint`, `showEn`.
- Produces: `FilterPanel` 新增 prop `candidates: PlacePoint[]`；`MapSearch` 组件。

- [ ] **Step 1: 改造 `FilterPanel` 使用共享搜索**

在 `src/pages/MapPage.tsx` 中：

- 导入 `searchPlaces, mapSearchCandidates`。
- `FilterPanel` props 增加 `candidates: PlacePoint[]`。
- 将 `results` useMemo 改为：

```ts
const results = useMemo(
  () => searchPlaces(props.candidates, index, query),
  [props.candidates, index, query],
);
```

- `MapView` 在 `stops` 之后计算候选点：

```ts
const searchPoints = useMemo(
  () => mapSearchCandidates(places, index, routeCat, collection?.points ?? null, hideFound, foundSet),
  [places, index, routeCat, collection, hideFound, foundSet],
);
```

- 传入 `<FilterPanel ... candidates={searchPoints} />`。

- [ ] **Step 2: 新增移动端搜索组件并渲染**

在 `MapPage.tsx` 新增 `MapSearch` 组件：

```tsx
function MapSearch({
  points,
  index,
  onPick,
}: {
  points: PlacePoint[];
  index: PlaceIndex;
  onPick: (p: PlacePoint) => void;
}) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchPlaces(points, index, query), [points, index, query]);
  const show = !!query.trim();
  return (
    <div className="map-search">
      <div className="search">
        <Icon name="search" size={20} className="search-icon" />
        <input
          className="input"
          type="search"
          placeholder="搜索点位或分类"
          aria-label="搜索点位"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {show && (
        <div className="map-search-results">
          {results.length === 0 && <p className="muted pad">无结果</p>}
          {results.map((p) => (
            <button
              key={p.k}
              className="row-btn"
              onClick={() => {
                onPick(p);
                setQuery("");
              }}
            >
              <span>
                {p.n}
                {showEn(p.n, p.e, index.catMeta.get(p.c)?.zh) && <span className="en block">{p.e}</span>}
              </span>
              <span className="muted">{index.catMeta.get(p.c)?.zh}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
```

在 `MapView` 的 `.map-wrap` 内、筛选按钮之前渲染：

```tsx
{!wide && <MapSearch points={searchPoints} index={index} onPick={focusPoint} />}
```

- [ ] **Step 3: 添加搜索样式**

在 `src/styles.css` 地图控制区域添加：

```css
.map-search {
  position: absolute;
  z-index: 1000;
  top: 12px;
  left: 12px;
  right: 64px;
}

.map-search-results {
  margin-top: 6px;
  max-height: 50dvh;
  overflow-y: auto;
  padding: 0 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.map-search-results .row-btn:last-child {
  border-bottom: 0;
}
```

在 `@media (max-width: 899.98px)` 的 `.quick` 规则中增加 `top: 60px;`（保留 `right: 64px;`）。桌面 `.quick` 保持 `top: 12px`。

- [ ] **Step 4: 验证构建**

Run: `npm run build`
Expected: 通过。

- [ ] **Step 5: Commit**

```bash
git add src/pages/MapPage.tsx src/styles.css
git commit -m "feat: add persistent mobile map search"
```

---

### Task 6: Sheet / 详情侧栏固定底栏槽位

**Files:**
- Modify: `src/components/ui.tsx:289-306, 383-472`
- Modify: `src/styles.css:838-869, 1846-1852`

**Interfaces:**
- Consumes: `ReactNode` (已导入)。
- Produces:
  - `Sheet` 新增可选 `footer?: ReactNode`、`close?: ReactNode`。
  - `TabLayout` 的 `detail` 新增可选 `actions?: ReactNode`。

- [ ] **Step 1: 扩展 `Sheet`**

在 `src/components/ui.tsx` 中：

```tsx
export function Sheet({
  onClose,
  label,
  footer,
  close,
  children,
}: {
  onClose: () => void;
  label: string;
  footer?: ReactNode;
  close?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className={`sheet enter${footer ? " has-footer" : ""}`}
        role="dialog"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" aria-hidden="true" />
        {close}
        {footer ? <div className="sheet-scroll">{children}</div> : children}
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </div>
  );
}
```

不传 `footer` / `close` 的现有调用保持原行为。

- [ ] **Step 2: 扩展 `TabLayout` 详情**

- `detail` 类型改为 `{ content: ReactNode | null; onClose: () => void; label: string; actions?: ReactNode }`。
- 桌面侧栏：

```tsx
<aside className={`detail enter${detail.actions ? " has-actions" : ""}`}>
  <CloseButton onClick={detail.onClose} />
  {detail.actions ? <div className="detail-scroll">{detail.content}</div> : detail.content}
  {detail.actions && <div className="detail-actions">{detail.actions}</div>}
</aside>
```

- 手机 / 平板详情 Sheet：

```tsx
<Sheet onClose={detail.onClose} label={detail.label} footer={detail.actions} close={<CloseButton onClick={detail.onClose} />}>
  {detail.content}
</Sheet>
```

- 其他筛选 Sheet 保持原调用方式。

- [ ] **Step 3: 添加底栏 CSS**

在 `src/styles.css` 的 sheet / detail 区域添加：

```css
.sheet.has-footer {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 8px 0 0;
}

.sheet.has-footer .sheet-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 16px 16px;
}

.sheet-footer,
.detail-actions {
  flex: none;
  display: flex;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
}

.sheet-footer {
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
}

.sheet-footer .btn,
.detail-actions .btn {
  flex: 1 1 0;
  width: auto;
  min-width: 0;
  min-height: 44px;
  margin-top: 0;
  padding: 0 8px;
  gap: 4px;
}

.detail.has-actions {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}

.detail.has-actions .detail-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 44px 16px 16px;
}
```

注意：`.detail.has-actions` 的 `padding: 0` 必须压过后面 `.detail { padding-top: 44px }` 的旧规则（特异性更高，保持放在该规则前或后都可以）。

- [ ] **Step 4: 验证构建**

Run: `npm run build`
Expected: 通过。

- [ ] **Step 5: Commit**

```bash
git add src/components/ui.tsx src/styles.css
git commit -m "feat: add fixed footer slots to sheet and detail layout"
```

---

### Task 7: 图鉴详情底栏操作

**Files:**
- Modify: `src/pages/CatalogPage.tsx:155-357`
- Modify: `src/pages/CatalogTabs.tsx:156-372`

**Interfaces:**
- Consumes: Task 2 的 `setOwnedMany`; Task 6 的 `TabLayout.detail.actions`; 现有 `MapTargetLink`, `MapTarget`, `toggleOwned`, `useOwned`, `Icon`.
- Produces: `ClothingActions` 组件（`CatalogPage.tsx` 内部）。

- [ ] **Step 1: 服饰 / 手表详情底栏**

在 `src/pages/CatalogPage.tsx` 中：

- 导入 `setOwnedMany`。
- `ClothingDetail` 移除 `target` prop、`MapTargetLink` 和 `MapTarget` 依赖（`MapTarget` 仍供 `ClothingActions` 使用）。
- 新增 `ClothingActions`：

```tsx
function ClothingActions({
  item,
  ownedSet,
  target,
}: {
  item: ClothingItem;
  ownedSet: Set<string>;
  target: MapTarget | null;
}) {
  const ids = item.v.map((v) => v.id);
  const single = ids.length === 1;
  const allOwned = ids.length > 0 && ids.every((id) => ownedSet.has(id));
  function onClick(): void {
    if (single) toggleOwned(ids[0]);
    else if (allOwned) setOwnedMany(ids, false);
    else setOwnedMany(ids.filter((id) => !ownedSet.has(id)), true);
  }
  return (
    <>
      <MapTargetLink target={target} />
      <button className={`btn ${allOwned ? "found-btn" : "primary"}`} aria-pressed={allOwned} onClick={onClick}>
        {allOwned ? (
          <>
            <Icon name="check" size={18} /> {single ? "已拥有" : "全部已拥有"}
          </>
        ) : single ? (
          "标记为已拥有"
        ) : (
          "标记全部已拥有"
        )}
      </button>
    </>
  );
}
```

- `ClothingTab` 的 `detail` 改为：

```tsx
detail={{
  content: open && <ClothingDetail item={open} color={color} vc={vc} ownedSet={ownedSet} />,
  actions: open && <ClothingActions item={open} ownedSet={ownedSet} target={openTarget} />,
  onClose: () => setOpenId(null),
  label: "服饰详情",
}}
```

- 行内 `OwnedToggle` 保持不变。

- [ ] **Step 2: 载具 / 武器 / 动物详情底栏**

在 `src/pages/CatalogTabs.tsx` 中：

- `VehiclesTab`：从 `MediaDetail` 中移除 `<MapTargetLink target={openTarget} />`；在 `detail` 对象加 `actions: openTarget ? <MapTargetLink target={openTarget} /> : null`。
- `WeaponsTab`：从 `MediaDetail` 中移除 `<MapTargetLink ... />`；在 `detail` 对象加 `actions: <MapTargetLink target={WEAPON_TARGET} label="查看武器商店" />`。
- `AnimalsTab`：从 `MediaDetail` 中移除 `<MapTargetLink ... />`；在 `detail` 对象加 `actions: openTarget ? <MapTargetLink target={openTarget} label={mapLabel} /> : null`。
- `MediaDetail` 本身不改；`BarberTab`、`TattooTab`、`StoresTab` 不变。

- [ ] **Step 3: 运行测试和构建**

Run: `npm test && npm run build`
Expected: 全部 PASS，构建通过。

- [ ] **Step 4: Commit**

```bash
git add src/pages/CatalogPage.tsx src/pages/CatalogTabs.tsx
git commit -m "feat: pin catalog detail actions to fixed footer"
```

---

## 手动验收（实现完成后）

- 手机宽度（< 900px）地图：点卡正文滚动时复制密码 / 已找到按钮始终可见；无按钮时不出现空底栏。
- 路书模式：标记当前点为已找到后自动跳到下一处；取消标记不跳；最后一点完成后关闭点卡，路书条显示剩余 0；上一个 / 下一个按钮状态正确。
- 手机地图：顶部搜索框、筛选按钮、下移后的快捷图层不重叠；搜索选中后定位并清空；普通 / 路书 / 集合模式搜索范围正确。
- 图鉴手机 Sheet：正文滚动时底栏固定；单款已拥有切换正确；多款全部标记 / 全部取消正确；行内单独勾选保留；有目标时地图链接在底栏，无目标时不显示空底栏。
- 桌面：左侧筛选面板搜索可用；点卡固定底栏；图鉴详情侧栏正文滚动且底栏固定。
- 载具 / 武器 / 动物详情底栏只显示地图链接（有目标时）；美容美发 / 纹身 / 服装店列表无回归。
