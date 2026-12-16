# 图鉴地图跳转实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为图鉴条目增加到地图对应点位或点位集合的跳转，并让地图支持展示和定位匹配点位集合。

**Architecture:** 新增纯函数模块 `catalogMap.ts` 在运行时根据现有 `places`、`stores` 和图鉴数据计算目标；新增 `mapCollection.ts` 解析地图的 `points`/`cat` 参数；地图页增加集合模式，图鉴详情和行内通过共享链接组件跳转。不修改数据导入脚本或 `public/data`。

**Tech Stack:** React 19, React Router 7, TypeScript, Vite, Leaflet, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-catalog-map-links-design.md`

## Global Constraints

- 不运行或修改 `scripts/import-data.ts`，不修改 `public/data/*`。
- 保持现有 `?place=` 单点和 `?route=` 路线行为不变。
- 不新增依赖；界面文案使用中文。
- 匹配逻辑保持纯函数、可用 Vitest 单元测试覆盖，测试使用小型夹具，不锁死真实数据数量。
- 每个任务结束运行相关测试；最终必须通过 `npm test` 和 `npm run build`。
- 修改遵循现有代码风格；不要在 `<button>` 内嵌套 `<Link>`。

## Review Focus

- 手表名含引号/撇号/大小写/标点，以及点位名 `" - 地点"` 后缀时不能误匹配或漏匹配；Task 1 测试覆盖。
- 服装货架类别无匹配、店铺 `place` 为 `null`、多个店铺指向同一点位时的回退与去重；Task 1 测试覆盖。
- 非鱼类动物、没有生成点的普通载具应无地图目标；Task 1 测试覆盖。
- 地图查询参数冲突或无效：`route`/`place` 优先，`points` 去重并忽略未知 key，存在但无效的 `points` 不回落 `cat`；Task 2 测试覆盖。
- 未知分类、空分类或单点集合的解析结果；Task 2 测试覆盖。

---

### Task 1: 图鉴条目到地图目标的纯函数映射

**Files:**
- Create: `src/lib/catalogMap.ts`
- Create: `src/lib/catalogMap.test.ts`

**Interfaces:**
- Consumes: `PlacePoint`, `PlacesData`, `Store`, `ClothingItem`, `Vehicle`, `Animal` from `src/data/types.ts`; `taxonomy` from `scripts/spec/catalog-taxonomy.json`.
- Produces:
  - `type MapTarget = { kind: "point"; key: string } | { kind: "points"; keys: string[] } | { kind: "category"; categoryId: string }`
  - `const BARBER_TARGET`, `TATTOO_TARGET`, `WEAPON_TARGET: MapTarget`
  - `normalizeName(value: string): string`
  - `mapTargetHref(target: MapTarget): string`
  - `clothingTarget(item: ClothingItem, places: PlacesData, stores: Store[]): MapTarget | null`
  - `vehicleTarget(item: Vehicle, places: PlacesData): MapTarget | null`
  - `animalTarget(item: Animal, places: PlacesData): MapTarget | null`

- [ ] **Step 1: 写失败测试**

Create `src/lib/catalogMap.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { Animal, ClothingItem, PlacePoint, PlacesData, Store, Vehicle } from "../data/types";
import {
  BARBER_TARGET,
  TATTOO_TARGET,
  WEAPON_TARGET,
  animalTarget,
  clothingTarget,
  mapTargetHref,
  normalizeName,
  vehicleTarget,
} from "./catalogMap";

const pt = (k: string, c: string, n: string, e?: string): PlacePoint => ({ k, c, n, e, x: 0, y: 0, s: "gtavimap" });
const places = (points: PlacePoint[]): PlacesData => ({ snapshot: "2026-12-16", groups: [], points });
const store = (id: string, place: string | null, cats: string[]): Store => ({
  id, en: id, zh: id, brand: id, type: "Clothing", x: 0, y: 0, place, cats,
});
const item = (en: string, sec: string, sub: string): ClothingItem => ({ id: en, en, zh: en, sec, sub, v: [] });
const car = (en: string): Vehicle => ({ id: en, en, zh: en, desc: "", g: "sports", c: "sports", r: null });
const animal = (en: string, g: string): Animal => ({ id: en, en, zh: en, desc: "", g });

describe("normalizeName", () => {
  it("folds case, quotes and punctuation", () => {
    expect(normalizeName("Crowex Octane 'Elite' - X")).toBe("crowex octane elite x");
    expect(normalizeName("B&G  Ark-Royal")).toBe("b g ark royal");
  });
});

describe("mapTargetHref", () => {
  it("encodes point, points and category targets", () => {
    expect(mapTargetHref({ kind: "point", key: "a b" })).toBe("/map?place=a%20b");
    expect(mapTargetHref({ kind: "points", keys: ["k1", "k/2"] })).toBe("/map?points=k1,k%2F2");
    expect(mapTargetHref({ kind: "category", categoryId: "native_gun_stores" })).toBe("/map?cat=native_gun_stores");
  });
});

describe("clothingTarget watches", () => {
  const watchPlaces = places([
    pt("w1", "native_luxury_watches", "Crowex Octane 'Elite' - Warehouse"),
    pt("w2", "native_luxury_watches", "Crowex Ambassador - A"),
    pt("w3", "native_luxury_watches", "Crowex Ambassador - B"),
    pt("w4", "native_luxury_watches", "Novak - Rockridge"),
  ]);

  it("matches normalized model base for one and many points", () => {
    expect(clothingTarget(item("Crowex Octane 'Elite'", "accessories", "watches"), watchPlaces, [])).toEqual({ kind: "point", key: "w1" });
    expect(clothingTarget(item("Crowex Ambassador", "accessories", "watches"), watchPlaces, [])).toEqual({ kind: "points", keys: ["w2", "w3"] });
  });

  it("falls back to watch-shelf stores, ignores null places and avoids prefix matches", () => {
    const stores = [store("s1", "p1", ["手表"]), store("s2", null, ["手表"]), store("s3", "p3", ["T恤"])];
    expect(clothingTarget(item("Eraso Analog Watch", "accessories", "watches"), watchPlaces, stores)).toEqual({ kind: "point", key: "p1" });
    expect(clothingTarget(item("Novak Laurent Haute Grandeur", "accessories", "watches"), watchPlaces, stores)).toEqual({ kind: "point", key: "p1" });
    expect(clothingTarget(item("Eraso Analog Watch", "accessories", "watches"), watchPlaces, [])).toBeNull();
  });
});

describe("clothingTarget stores", () => {
  const stores = [
    store("a", "p1", ["T恤"]),
    store("b", null, ["T恤"]),
    store("c", "p2", ["T恤"]),
    store("d", "p2", ["背心"]),
    store("e", "p3", ["背心"]),
  ];

  it("uses matching shelf stores and dedupes place keys", () => {
    expect(clothingTarget(item("Tee", "tops", "t-shirts"), places([]), stores)).toEqual({ kind: "points", keys: ["p1", "p2"] });
    expect(clothingTarget(item("Tank", "tops", "tank-tops"), places([]), stores)).toEqual({ kind: "points", keys: ["p2", "p3"] });
  });

  it("falls back to all stores with places when the shelf category has no match", () => {
    expect(clothingTarget(item("Jacket", "tops", "jackets"), places([]), stores)).toEqual({ kind: "points", keys: ["p1", "p2", "p3"] });
    expect(clothingTarget(item("Odd", "other", "other"), places([]), [])).toBeNull();
  });
});

describe("vehicleTarget", () => {
  const data = places([
    pt("v1", "native_vehicle_spawns", "莫吉托风暴", "Mojito Tempesta"),
    pt("v2", "standout_vehicles", "《传动轴》铁腕", "DriveShaft Gauntlet"),
  ]);

  it("matches exact normalized English names", () => {
    expect(vehicleTarget(car("Mojito Tempesta"), data)).toEqual({ kind: "point", key: "v1" });
    expect(vehicleTarget(car("DriveShaft Gauntlet"), data)).toEqual({ kind: "point", key: "v2" });
    expect(vehicleTarget(car("Other Car"), data)).toBeNull();
  });
});

describe("animalTarget", () => {
  const data = places([pt("f1", "native_fishing_hotspots", "糖果鱼", "Candy Fish")]);

  it("matches fishing hotspots and falls back to the fishing category", () => {
    expect(animalTarget(animal("Candy Fish", "Fishing"), data)).toEqual({ kind: "point", key: "f1" });
    expect(animalTarget(animal("Rock Sea Bass", "Fishing"), data)).toEqual({ kind: "category", categoryId: "native_fishing_hotspots" });
    expect(animalTarget(animal("Deer", "Mammals"), data)).toBeNull();
  });
});

it("pins category targets", () => {
  expect(BARBER_TARGET).toEqual({ kind: "category", categoryId: "native_hair_beauty" });
  expect(TATTOO_TARGET).toEqual({ kind: "category", categoryId: "native_tattoos" });
  expect(WEAPON_TARGET).toEqual({ kind: "category", categoryId: "native_gun_stores" });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/lib/catalogMap.test.ts`
Expected: FAIL because `./catalogMap` does not exist.

- [ ] **Step 3: 实现 `src/lib/catalogMap.ts`**

实现规则（必须与测试一致）：

- `normalizeName`: 转小写，删除 `'`、`’`、`"`，其余非 `a-z0-9` 连续字符替换为单个空格，首尾 trim。
- `mapTargetHref`: `point` → `/map?place=${encodeURIComponent(key)}`；`points` → `/map?points=${keys.map(encodeURIComponent).join(",")}`；`category` → `/map?cat=${encodeURIComponent(categoryId)}`。
- 辅助 `targetFromKeys(keys: string[])`: 过滤空值、按首次出现去重；0 个返回 `null`，1 个返回 `{ kind: "point", key }`，多个返回 `{ kind: "points", keys }`。
- `clothingTarget`:
  - 当 `item.sub === "watches"`：在 `places.points` 中取 `c === "native_luxury_watches"` 的点，点位名称按 `" - "` 分割取第一段后与 `item.en` 各自 `normalizeName` 做完全相等比较；有匹配则 `targetFromKeys`。否则回退 `stores` 中 `place !== null && cats.includes("手表")` 的 `place`，无匹配返回 `null`。
  - 其他服饰：用 taxonomy 中 `clothing.subs` 和 `clothing.otherSub` 建立 `sub id -> zh` 映射；先取 `place !== null && cats.includes(zh)` 的店铺；若为空则取所有 `place !== null` 的店铺；对 `place` 做 `targetFromKeys`。
- `vehicleTarget`: 在 `c` 为 `native_vehicle_spawns` 或 `standout_vehicles` 的点中，按 `normalizeName(p.e ?? p.n) === normalizeName(item.en)` 匹配；有匹配返回 `targetFromKeys(points.map(p => p.k))`，否则 `null`。
- `animalTarget`: `item.g !== "Fishing"` 返回 `null`；在 `native_fishing_hotspots` 中按 `normalizeName(p.e ?? p.n) === normalizeName(item.en)` 匹配，有匹配返回点位目标，否则返回 `{ kind: "category", categoryId: "native_fishing_hotspots" }`。
- 常量：`BARBER_TARGET = { kind: "category", categoryId: "native_hair_beauty" }`；`TATTOO_TARGET = { kind: "category", categoryId: "native_tattoos" }`；`WEAPON_TARGET = { kind: "category", categoryId: "native_gun_stores" }`。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/lib/catalogMap.test.ts`
Expected: PASS.

- [ ] **Step 5: 提交**

```bash
git add src/lib/catalogMap.ts src/lib/catalogMap.test.ts
git commit -m "feat: map catalog entries to place targets"
```

---

### Task 2: 地图集合查询参数解析

**Files:**
- Create: `src/lib/mapCollection.ts`
- Create: `src/lib/mapCollection.test.ts`

**Interfaces:**
- Consumes: `PlaceIndex` from `src/lib/places.ts`; `PlacePoint` from `src/data/types.ts`.
- Produces:
  - `interface MapCollection { kind: "points" | "category"; points: PlacePoint[]; categoryId: string | null }`
  - `interface MapCollectionParams { route?: string | null; place?: string | null; points?: string | null; cat?: string | null }`
  - `parsePointKeys(raw: string | null): string[]`
  - `resolveMapCollection(params: MapCollectionParams, index: PlaceIndex): MapCollection | null`

- [ ] **Step 1: 写失败测试**

Create `src/lib/mapCollection.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { PlacePoint } from "../data/types";
import type { PlaceIndex } from "./places";
import { parsePointKeys, resolveMapCollection } from "./mapCollection";

const point = (k: string, c: string): PlacePoint => ({ k, c, n: k, x: 0, y: 0, s: "gtavimap" });
const p1 = point("p1", "cat1");
const p2 = point("p2", "cat1");
const p3 = point("p3", "cat2");
const index: PlaceIndex = {
  pointByKey: new Map([p1, p2, p3].map((p) => [p.k, p])),
  pointsByCat: new Map([["cat1", [p1, p2]], ["cat2", [p3]]]),
  catMeta: new Map([
    ["cat1", { zh: "类别一", en: "Cat 1", color: "#fff", track: false, groupId: "g" }],
    ["cat2", { zh: "类别二", en: "Cat 2", color: "#fff", track: false, groupId: "g" }],
    ["empty", { zh: "空类别", en: "Empty", color: "#fff", track: false, groupId: "g" }],
  ]),
  trackableByCat: new Map(),
};

describe("parsePointKeys", () => {
  it("splits, trims, drops empties and dedupes", () => {
    expect(parsePointKeys(" p1, p2,,p1 , p3 ")).toEqual(["p1", "p2", "p3"]);
    expect(parsePointKeys(null)).toEqual([]);
  });
});

describe("resolveMapCollection", () => {
  it("respects route and place priority", () => {
    expect(resolveMapCollection({ route: "cat1", points: "p1,p2" }, index)).toBeNull();
    expect(resolveMapCollection({ place: "p1", points: "p1,p2" }, index)).toBeNull();
    expect(resolveMapCollection({ route: "missing", place: "missing", points: "p2,p1" }, index)?.points.map((p) => p.k)).toEqual(["p2", "p1"]);
  });

  it("resolves specific points in order, ignoring unknown and duplicates", () => {
    const r = resolveMapCollection({ points: "p2,missing,p1,p2" }, index);
    expect(r?.kind).toBe("points");
    expect(r?.categoryId).toBeNull();
    expect(r?.points.map((p) => p.k)).toEqual(["p2", "p1"]);
    expect(resolveMapCollection({ points: "p1" }, index)?.points.map((p) => p.k)).toEqual(["p1"]);
  });

  it("treats a present but invalid points list as no collection", () => {
    expect(resolveMapCollection({ points: "missing", cat: "cat1" }, index)).toBeNull();
  });

  it("resolves categories with points and ignores unknown or empty categories", () => {
    const r = resolveMapCollection({ cat: "cat1" }, index);
    expect(r?.kind).toBe("category");
    expect(r?.categoryId).toBe("cat1");
    expect(r?.points.map((p) => p.k)).toEqual(["p1", "p2"]);
    expect(resolveMapCollection({ cat: "missing" }, index)).toBeNull();
    expect(resolveMapCollection({ cat: "empty" }, index)).toBeNull();
  });

  it("returns null when no collection parameter is present", () => {
    expect(resolveMapCollection({}, index)).toBeNull();
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run src/lib/mapCollection.test.ts`
Expected: FAIL because `./mapCollection` does not exist.

- [ ] **Step 3: 实现 `src/lib/mapCollection.ts`**

实现规则：

- `parsePointKeys`: `raw` 为 null/空返回 `[]`；按 `,` 分割、trim、过滤空串、按首次出现去重。
- `resolveMapCollection`:
  1. `params.route` 存在于 `index.catMeta` → 返回 `null`（路线优先）。
  2. `params.place` 存在于 `index.pointByKey` → 返回 `null`（单点优先）。
  3. 若 `params.points` 非空：`parsePointKeys` 后仅保留 `index.pointByKey` 存在的 key；有结果返回 `{ kind: "points", points, categoryId: null }`，否则直接返回 `null`（不回落 `cat`）。
  4. 若 `params.cat` 存在于 `index.catMeta` 且 `index.pointsByCat.get(cat)` 非空，返回 `{ kind: "category", points, categoryId: cat }`。
  5. 其他返回 `null`。

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run src/lib/mapCollection.test.ts`
Expected: PASS.

- [ ] **Step 5: 提交**

```bash
git add src/lib/mapCollection.ts src/lib/mapCollection.test.ts
git commit -m "feat: parse map collection query params"
```

---

### Task 3: 地图页点位集合模式

**Files:**
- Modify: `src/pages/MapPage.tsx`
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `resolveMapCollection` from `../lib/mapCollection`; existing `MapView` state (`index`, `catMeta`, `enabled`, `enabledList`, `setCats`, `foundSet`, `hideFound`, `selectedKey`, `setSelectedKey`, `mapRef`, `focusPoint`, `navigate`).
- Produces: `MapView` 对 `?points=` 和 `?cat=` 的展示与交互。

- [ ] **Step 1: 读取参数并解析集合**

在 `MapView` 顶部现有 `place`/`routeParam` 读取旁加入：

```ts
const pointsParam = params.get("points");
const catParam = params.get("cat");
```

在 `routeCat` 定义之后、`visible` 之前加入：

```ts
const collection = useMemo(
  () => resolveMapCollection({ route: routeParam, place, points: pointsParam, cat: catParam }, index),
  [routeParam, place, pointsParam, catParam, index],
);
```

- [ ] **Step 2: 集合模式下只显示目标点位并启用分类**

- `visible` 的 `useMemo` 最前面：若 `collection` 非空，只遍历 `collection.points` 生成 marker 项，颜色取 `catMeta.get(p.c)?.color ?? "#888"`，`trackable` 按 `p.tr ?? meta?.track`，`found` 按 `foundSet.has(p.k)`；不应用 `hideFound`，直接返回 `out`。
- `clustered` 条件改为 `!routeCat && !collection && ...`。
- 新增 effect：集合激活时把 `collection.points` 涉及的分类中尚未启用的分类加入 `setCats([...enabledList, ...missing])`。
- 新增 effect：集合激活时，若只有 1 个点则 `setSelectedKey` 并 `mapRef.current?.flyTo(L.latLng(p.y, p.x), 6)`；若多个点则 `setSelectedKey(null)` 并 `fitBounds(L.latLngBounds(points.map(p => L.latLng(p.y, p.x))).pad(0.1))`。
- 标记点击处理改为 `collection ? focusPoint(p) : setSelectedKey(p.k)`，这样集合模式下点击地图标记也会飞到该点并保留集合条。
- 顶部 quick layer chips：`disabled={!!routeCat || !!collection}`，选中态为 `on && !routeCat && !collection`。
- 地图容器 class：`routeCat || collection ? " with-strip" : ""`。

- [ ] **Step 3: 渲染底部集合条**

在现有 route strip 之后加入：

```tsx
{collection && (
  <div className="fc collection-strip">
    <div className="collection-info">
      <strong>
        {collection.kind === "category"
          ? (collection.categoryId && catMeta.get(collection.categoryId)?.zh) || "点位集合"
          : "匹配点位"}
      </strong>
      <span className="muted"><span className="num">{collection.points.length}</span> 个点位</span>
    </div>
    <ScrollRow className="collection-list">
      {collection.points.map((p) => (
        <button
          key={p.k}
          className={`fc-chip${selectedKey === p.k ? " on" : ""}`}
          onClick={() => focusPoint(p)}
        >
          {p.n}
        </button>
      ))}
    </ScrollRow>
    <button className="fc-icon" aria-label="退出" onClick={() => navigate("/map")}>
      <Icon name="close" size={20} />
    </button>
  </div>
)}
```

- [ ] **Step 4: 添加集合条样式**

在 `src/styles.css` 的 `.route-strip` 附近加入：

```css
.collection-strip {
  position: absolute;
  z-index: 1000;
  left: 12px;
  right: 12px;
  bottom: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 4px 4px 4px 12px;
  min-width: 0;
}

.collection-info {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex: none;
  white-space: nowrap;
}

.collection-list {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.collection-list::-webkit-scrollbar {
  display: none;
}

.collection-list .fc-chip {
  flex: none;
}
```

在 `@media (max-width: 899.98px)` 中把 `.route-strip` 的定位规则同时应用到 `.collection-strip`（或将现有 `.route-strip` 选择器改为 `.route-strip, .collection-strip`），保持 `left: 12px; right: 12px; bottom: 40px;`。

- [ ] **Step 5: 验证**

Run: `npm test`
Expected: 所有现有测试与 Task 1/2 测试 PASS。

Run: `npm run build`
Expected: `tsc -b` 和 `vite build` 成功。

- [ ] **Step 6: 提交**

```bash
git add src/pages/MapPage.tsx src/styles.css
git commit -m "feat: add map point collection mode"
```

---

### Task 4: 共享地图链接组件与服饰/发型/纹身入口

**Files:**
- Create: `src/components/MapTargetLink.tsx`
- Modify: `src/pages/CatalogPage.tsx`
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `MapTarget`, `mapTargetHref`, `clothingTarget`, `BARBER_TARGET`, `TATTOO_TARGET` from `src/lib/catalogMap.ts`; `loadPlaces`, `loadStores` from `src/lib/data.ts`.
- Produces: `MapTargetLink({ target, label, iconOnly }: { target: MapTarget | null; label?: string; iconOnly?: boolean })`，返回 `Link` 或 `null`。

- [ ] **Step 1: 创建 `src/components/MapTargetLink.tsx`**

```tsx
import { Link } from "react-router";
import { Icon } from "./icons";
import { mapTargetHref } from "../lib/catalogMap";
import type { MapTarget } from "../lib/catalogMap";

export function MapTargetLink({
  target,
  label,
  iconOnly,
}: {
  target: MapTarget | null;
  label?: string;
  iconOnly?: boolean;
}) {
  if (!target) return null;
  const text =
    label ??
    (target.kind === "point"
      ? "地图定位"
      : target.kind === "points"
        ? `查看 ${target.keys.length} 个点位`
        : "查看地图集合");
  const to = mapTargetHref(target);
  if (iconOnly) {
    return (
      <Link to={to} className="row-pin" aria-label={text} title={text}>
        <Icon name="pin" size={20} />
      </Link>
    );
  }
  return (
    <Link to={to} className="btn wide map-link">
      <Icon name="pin" size={18} />
      {text}
    </Link>
  );
}
```

- [ ] **Step 2: 接入 `CatalogPage.tsx` 的服饰、发型、纹身**

- 增加 imports：
  - `loadPlaces`, `loadStores` 加入 `../lib/data` 的 import。
  - `PlacesData`, `Store` 加入 `../data/types` 的 type import。
  - `BARBER_TARGET`, `TATTOO_TARGET`, `clothingTarget` 和 type `MapTarget` 从 `../lib/catalogMap` 导入。
  - `MapTargetLink` 从 `../components/MapTargetLink` 导入。
- `CatalogPage` 中加载（放在现有 `useAsync(loadCatalog)` 之后、任何条件 `return` 之前，遵守 Hooks 规则）：

```tsx
const { data: places } = useAsync(loadPlaces);
const { data: stores } = useAsync(loadStores);
```

- `TabBody` props 增加 `places: PlacesData | null; stores: Store[] | null;`，由 `CatalogPage` 传入 `<TabBody key={tab} tab={tab} data={data} places={places} stores={stores?.stores ?? null} />`；`clothing` 和 `watches` 分支把 `places`、`stores` 传给 `ClothingTab`。
- `ClothingTab` props 增加 `places: PlacesData | null; stores: Store[] | null;`；在 `open` 后计算：

```tsx
const openTarget = open && places && stores ? clothingTarget(open, places, stores) : null;
```

- 给 `ClothingDetail` 传 `target={openTarget}`，其 props 增加 `target: MapTarget | null`；在 `ClothingDetail` 详情内容底部（变体列表 `</div>` 之后、`</>` 之前）渲染 `<MapTargetLink target={target} />`。
- `BarberTab` 的每个 `.row` 在 `OwnedToggle` 后加入：

```tsx
<MapTargetLink target={BARBER_TARGET} label="查看美容美发店" iconOnly />
```

- `TattooTab` 的每个 `.tattoo-row` 在 `.variant-toggles` 后加入：

```tsx
<MapTargetLink target={TATTOO_TARGET} label="查看纹身店" iconOnly />
```

- 不修改 `StoresTab` 现有链接。

- [ ] **Step 3: 添加按钮间距样式**

在 `src/styles.css` 的 `.btn` 样式附近加入：

```css
.map-link {
  gap: 8px;
}
```

- [ ] **Step 4: 验证**

Run: `npm test`
Expected: PASS。

Run: `npm run build`
Expected: 成功。

- [ ] **Step 5: 提交**

```bash
git add src/components/MapTargetLink.tsx src/pages/CatalogPage.tsx src/styles.css
git commit -m "feat: link clothing, barber and tattoo catalog entries to map"
```

---

### Task 5: 载具、武器、动物详情地图入口

**Files:**
- Modify: `src/pages/CatalogTabs.tsx`
- Modify: `src/pages/CatalogPage.tsx`

**Interfaces:**
- Consumes: `MapTargetLink` from `../components/MapTargetLink`; `WEAPON_TARGET`, `animalTarget`, `vehicleTarget` from `../lib/catalogMap`; `PlacesData` from `../data/types`.
- Produces: `VehiclesTab` 和 `AnimalsTab` 接受 `places: PlacesData | null` prop；三个详情面板显示地图入口。

- [ ] **Step 1: 给 `CatalogPage.tsx` 的载具和动物页传 `places`**

把渲染改为：

```tsx
{tab === "vehicles" && <VehiclesTab places={places} />}
{tab === "weapons" && <WeaponsTab />}
{tab === "animals" && <AnimalsTab places={places} />}
```

- [ ] **Step 2: 修改 `CatalogTabs.tsx`**

- imports 增加 `MapTargetLink`、`WEAPON_TARGET`/`animalTarget`/`vehicleTarget`（从 `../lib/catalogMap`）、type `PlacesData`（从 `../data/types`）。
- `VehiclesTab({ places }: { places: PlacesData | null })`：在 `open` 后计算 `const openTarget = open && places ? vehicleTarget(open, places) : null;`；在 `MediaDetail` 的 `<Ratings ... />` 后加入 `<MapTargetLink target={openTarget} />`。
- `WeaponsTab`：在武器 `MediaDetail` 的 `<Ratings ... />` 后加入 `<MapTargetLink target={WEAPON_TARGET} label="查看武器商店" />`；装备列表不加链接。
- `AnimalsTab({ places }: { places: PlacesData | null })`：在 `open` 后计算：

```tsx
const openTarget = open && places ? animalTarget(open, places) : null;
const mapLabel = openTarget?.kind === "category" ? "查看钓鱼点" : undefined;
```

并在详情内容末尾（`size` 之后）加入 `<MapTargetLink target={openTarget} label={mapLabel} />`。

- `StoresTab` 保持不变。

- [ ] **Step 3: 验证**

Run: `npm test`
Expected: PASS。

Run: `npm run build`
Expected: 成功。

- [ ] **Step 4: 提交**

```bash
git add src/pages/CatalogTabs.tsx src/pages/CatalogPage.tsx
git commit -m "feat: link vehicle, weapon and animal catalog entries to map"
```

---

### Task 6: 整体检查与最终验证

**Files:**
- 无新增文件；检查前五个任务的改动。

- [ ] **Step 1: 运行完整测试与构建**

Run: `npm test`
Expected: 全部 PASS。

Run: `npm run build`
Expected: 构建成功。

- [ ] **Step 2: 检查关键行为**

确认：
- 图鉴详情中单点显示“地图定位”，多点显示“查看 N 个点位”，分类回退显示对应中文标签。
- 无匹配项（普通载具、非鱼类动物、无 `place` 店铺等）不渲染地图链接。
- 发型/纹身行内的 pin 图标有 `aria-label`，点击进入对应分类集合。
- 地图 `?points=` 只显示目标点位，底部集合条可点击单个点并退出；`?place=` 与 `?route=` 原行为未变。
- 未修改 `scripts/import-data.ts` 或 `public/data`。

- [ ] **Step 3: 提交计划勾选状态（可选）**

如果任务执行时按本计划勾选 checkbox，提交最终状态：

```bash
git add docs/superpowers/plans/2026-12-16-catalog-map-links.md
git commit -m "docs: update catalog map links plan progress"
```
