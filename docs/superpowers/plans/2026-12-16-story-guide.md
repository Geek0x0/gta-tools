# Story Guide Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Xiaohongshu-curated chapter must-do/missable/caveat notes to `/guide/story` without touching generated `story.json`.

**Architecture:** Keep `public/data/story-guide.json` as a manually maintained data file separate from generated `story.json`. Add typed loading in `src/data/types.ts` and `src/lib/data.ts`, validate the data against `story.json` in tests, and render chapter-level guide cards on `GuideStoryPage` using a small pure helper for labels and mission-name resolution.

**Tech Stack:** Vite, React 19, TypeScript, React Router, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-story-guide-design.md`

## Global Constraints

- Do not modify `public/data/story.json`, `scripts/import-data.ts`, or mission title/desc/objectives/fail-condition text.
- Exclude money exploits/bugs from guide content.
- Every guide item must have at least one source with `title`, `author`, and `noteId`.
- All mission ids in `story-guide.json` must exist in the same chapter of `story.json`.
- Guide content is community-sourced and version-dependent; UI must show the updated date and a version caveat.
- Chinese UI copy; keep existing visual style and CSS variables.

## Review Focus

- A stale mission id after `npm run data` regenerates `story.json`: validation test fails.
- Duplicate item ids, unknown chapter numbers, invalid kinds, empty sources, or malformed note ids: validation test fails.
- A chapter present in `story.json` but missing from `story-guide.json`, or an empty guide chapter: validation test fails.
- Unknown mission ids passed to `relatedMissions` or mission order: helper test verifies unknown ids are ignored and returned missions preserve story order.
- Missing/failed `story-guide.json` load must not break the mission list: `GuideStoryPage` treats guide as optional.

---

### Task 1: Guide data model, loader, JSON, and validation test

**Files:**
- Create: `src/lib/storyGuideData.test.ts`
- Modify: `src/data/types.ts` (append after `Mission`)
- Modify: `src/lib/data.ts` (import type and add `loadStoryGuide`)
- Create: `public/data/story-guide.json`

**Interfaces:**
- Consumes: existing `load<T>(name)` in `src/lib/data.ts`; existing `StoryData`/`Chapter`/`Mission` in `src/data/types.ts`.
- Produces: `GuideKind`, `GuideSource`, `GuideItem`, `ChapterGuide`, `StoryGuideData`; `loadStoryGuide(): Promise<StoryGuideData>`.

- [ ] **Step 1: Write the failing data validation test**

Create `src/lib/storyGuideData.test.ts`:

```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { StoryData, StoryGuideData } from "../data/types.ts";

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const story = readJson<StoryData>("public/data/story.json");
const guide = readJson<StoryGuideData>("public/data/story-guide.json");
const KINDS = ["must", "missable", "warning", "tip"];

describe("story-guide.json", () => {
  it("has a valid updated date", () => {
    expect(guide.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(guide.updated))).toBe(false);
  });

  it("covers exactly the story chapters in order, each with items", () => {
    expect(guide.chapters.map((c) => c.n)).toEqual(story.chapters.map((c) => c.n));
    for (const chapter of guide.chapters) {
      expect(chapter.items.length).toBeGreaterThan(0);
    }
  });

  it("has unique item ids, valid kinds and non-empty sources", () => {
    const ids = new Set<string>();
    for (const chapter of guide.chapters) {
      for (const item of chapter.items) {
        expect(item.id).toMatch(/^[a-z0-9-]+$/);
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);
        expect(KINDS).toContain(item.kind);
        expect(item.title.trim().length).toBeGreaterThan(0);
        expect(item.body.trim().length).toBeGreaterThan(0);
        expect(item.sources.length).toBeGreaterThan(0);
        for (const source of item.sources) {
          expect(source.title.trim().length).toBeGreaterThan(0);
          expect(source.author.trim().length).toBeGreaterThan(0);
          expect(source.noteId).toMatch(/^[0-9a-f]{24}$/);
        }
      }
    }
  });

  it("only links missions that exist in the same chapter", () => {
    for (const chapterGuide of guide.chapters) {
      const storyChapter = story.chapters.find((c) => c.n === chapterGuide.n)!;
      const missionIds = new Set(storyChapter.missions.map((m) => m.id));
      for (const item of chapterGuide.items) {
        for (const missionId of item.missions ?? []) {
          expect(missionIds.has(missionId), `${item.id} -> ${missionId}`).toBe(true);
        }
      }
    }
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/lib/storyGuideData.test.ts`
Expected: FAIL because `public/data/story-guide.json` does not exist.

- [ ] **Step 3: Add guide types to `src/data/types.ts`**

Append after the `Mission` interface:

```ts
export type GuideKind = "must" | "missable" | "warning" | "tip";

export interface GuideSource {
  title: string;
  author: string;
  noteId: string;
}

export interface GuideItem {
  id: string;
  kind: GuideKind;
  title: string;
  body: string;
  /** Optional mission ids from the same chapter. */
  missions?: string[];
  sources: GuideSource[];
}

export interface ChapterGuide {
  n: number;
  items: GuideItem[];
}

export interface StoryGuideData {
  updated: string;
  chapters: ChapterGuide[];
}
```

- [ ] **Step 4: Add loader to `src/lib/data.ts`**

Add `StoryGuideData` to the type import from `../data/types`, and add after `loadStory`:

```ts
export const loadStoryGuide = () => load<StoryGuideData>("story-guide");
```

- [ ] **Step 5: Create `public/data/story-guide.json` with Appendix A content**

Use Appendix A verbatim.

- [ ] **Step 6: Run tests**

Run: `npx vitest run src/lib/storyGuideData.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 7: Commit**

```bash
git add src/data/types.ts src/lib/data.ts public/data/story-guide.json src/lib/storyGuideData.test.ts
git commit -m "feat: add curated story guide data"
```

---

### Task 2: Guide helper, chapter guide UI, styles, and hub subtitle

**Files:**
- Create: `src/lib/storyGuide.test.ts`
- Create: `src/lib/storyGuide.ts`
- Modify: `src/pages/GuideStoryPage.tsx`
- Modify: `src/pages/GuidePage.tsx`
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `GuideItem`, `Mission`, `GuideKind` from `src/data/types.ts`; `loadStoryGuide` from `src/lib/data.ts`.
- Produces: `GUIDE_KIND_LABELS: Record<GuideKind, string>`; `relatedMissions(item: GuideItem, missions: Mission[]): Mission[]`.

- [ ] **Step 1: Write the failing helper test**

Create `src/lib/storyGuide.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { GuideItem, Mission } from "../data/types.ts";
import { GUIDE_KIND_LABELS, relatedMissions } from "./storyGuide.ts";

const missions: Mission[] = [
  { id: "a", en: "A", zh: "甲", desc: "" },
  { id: "b", en: "B", zh: "乙", desc: "" },
  { id: "c", en: "C", zh: "丙", desc: "" },
];

const item = (ids?: string[]): GuideItem => ({
  id: "x",
  kind: "tip",
  title: "t",
  body: "b",
  missions: ids,
  sources: [{ title: "s", author: "a", noteId: "000000000000000000000000" }],
});

describe("storyGuide helper", () => {
  it("maps every kind to a Chinese label", () => {
    expect(GUIDE_KIND_LABELS).toEqual({
      must: "必做",
      missable: "易错过",
      warning: "注意",
      tip: "技巧",
    });
  });

  it("returns linked missions in story order and ignores unknown ids", () => {
    expect(relatedMissions(item(["c", "missing", "a"]), missions).map((m) => m.id)).toEqual(["a", "c"]);
  });

  it("returns an empty list when an item has no mission links", () => {
    expect(relatedMissions(item(), missions)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/lib/storyGuide.test.ts`
Expected: FAIL because `src/lib/storyGuide.ts` does not exist.

- [ ] **Step 3: Implement `src/lib/storyGuide.ts`**

```ts
import type { GuideItem, GuideKind, Mission } from "../data/types.ts";

export const GUIDE_KIND_LABELS: Record<GuideKind, string> = {
  must: "必做",
  missable: "易错过",
  warning: "注意",
  tip: "技巧",
};

export function relatedMissions(item: GuideItem, missions: Mission[]): Mission[] {
  const linked = new Set(item.missions ?? []);
  return missions.filter((m) => linked.has(m.id));
}
```

- [ ] **Step 4: Render guide cards in `src/pages/GuideStoryPage.tsx`**

Add imports:

```ts
import type { Mission } from "../data/types";
import { loadStory, loadStoryGuide, useAsync } from "../lib/data";
import { GUIDE_KIND_LABELS, relatedMissions } from "../lib/storyGuide";
```

Inside `GuideStoryPage`, load guide optionally:

```ts
const { data: guide } = useAsync(loadStoryGuide);
```

After `const c = ...`, resolve chapter guide:

```ts
const chapterGuide = guide?.chapters.find((g) => g.n === c.n);
```

Between `<SignHeading ...>第 {c.n} 章</SignHeading>` and `<div className="rows">`, insert:

```tsx
{chapterGuide && chapterGuide.items.length > 0 && (
  <section className="story-guide" aria-labelledby="story-guide-title">
    <div className="story-guide-head">
      <h2 id="story-guide-title">本章必做与注意</h2>
      <span className="muted">
        更新于 {guide?.updated} · 内容来自小红书玩家笔记，版本更新后可能变化，以游戏内为准
      </span>
    </div>
    <div className="guide-items">
      {chapterGuide.items.map((item) => {
        const linked = relatedMissions(item, c.missions);
        return (
          <article key={item.id} className={`guide-item guide-${item.kind}`}>
            <div className="guide-item-head">
              <span className={`guide-kind guide-kind-${item.kind}`}>{GUIDE_KIND_LABELS[item.kind]}</span>
              <h3>{item.title}</h3>
            </div>
            <p className="desc">{item.body}</p>
            {linked.length > 0 && (
              <div className="guide-missions">相关任务：{linked.map((m) => m.zh).join("、")}</div>
            )}
            <div className="guide-sources">
              <span className="muted">来源：</span>
              {item.sources.map((s) => (
                <span key={s.noteId} className="guide-source">
                  {s.author}《{s.title}》
                  <span className="guide-note-id">{s.noteId}</span>
                </span>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  </section>
)}
```

- [ ] **Step 5: Add story guide styles to `src/styles.css`**

Append:

```css
.story-guide {
  margin: 12px 0 20px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
}
.story-guide-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 10px;
}
.story-guide-head h2 {
  margin: 0;
  font-size: var(--fs-3);
}
.guide-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.guide-item {
  padding: 10px;
  border-left: 3px solid var(--muted);
  border-radius: 3px;
  background: var(--surface-2);
}
.guide-must { border-left-color: var(--accent); }
.guide-missable { border-left-color: var(--sun); }
.guide-warning { border-left-color: var(--danger); }
.guide-tip { border-left-color: var(--ok); }
.guide-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
}
.guide-item-head h3 {
  margin: 0;
  font-size: var(--fs-2);
}
.guide-kind {
  flex: none;
  padding: 1px 6px;
  border: 1px solid currentColor;
  border-radius: 3px;
  font-size: var(--fs-1);
}
.guide-kind-must { color: var(--accent); }
.guide-kind-missable { color: var(--sun); }
.guide-kind-warning { color: var(--danger); }
.guide-kind-tip { color: var(--ok); }
.guide-item .desc {
  margin: 6px 0 0;
  white-space: pre-wrap;
}
.guide-missions {
  margin-top: 6px;
  color: var(--muted);
  font-size: var(--fs-1);
}
.guide-sources {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 6px;
  color: var(--muted);
  font-size: var(--fs-1);
}
.guide-note-id {
  margin-left: 4px;
  opacity: 0.7;
}
```

- [ ] **Step 6: Update hub subtitle in `src/pages/GuidePage.tsx`**

Change the `/guide/story` row subtitle from `"各章任务、剧情概要与目标"` to `"各章任务、剧情概要、必做与注意事项"`.

- [ ] **Step 7: Run verification**

Run: `npm test`
Expected: all tests pass.
Run: `npm run build`
Expected: typecheck and Vite build succeed with no errors.

- [ ] **Step 8: Commit**

```bash
git add src/lib/storyGuide.ts src/lib/storyGuide.test.ts src/pages/GuideStoryPage.tsx src/pages/GuidePage.tsx src/styles.css
git commit -m "feat: show chapter must-do notes on story guide page"
```

---

## Appendix A: `public/data/story-guide.json`

```json
{
  "updated": "2026-12-16",
  "chapters": [
    {
      "n": 1,
      "items": [
        {
          "id": "ch1-skunk-ape",
          "kind": "missable",
          "title": "臭猿/柯克支线：结局与奖励",
          "body": "第1章可触发：先看生锈铁锚酒吧门口的传单，再联系柯克；电话不接时可先推进主线。支线共3阶段：夜间在哈姆雷特镇西侧追踪无人机、在沼泽找3个树上的玩偶、最后在木屋和直升机聚光灯下用麻醉枪收尾。结局选择：帮柯克打臭猿可得约 $5,000–$15,000 和特殊狙击枪，但柯克会被臭猿带上直升机后坠机；开枪打柯克或谁都不打没有钱。具体金额和细节以当前版本为准。",
          "sources": [
            { "title": "臭猿任务如何拿最多钱&背景故事", "author": "ロコネコ", "noteId": "6b055ba300000000090237ca" },
            { "title": "沼泽神秘巨猿 3 阶段全攻略", "author": "夏季芭乐游戏测评", "noteId": "6b20cded000000001100e744" }
          ]
        },
        {
          "id": "ch1-meditation",
          "kind": "tip",
          "title": "冥想点与收集提示",
          "body": "冥想点属于收集内容，有玩家实测第1章漏掉冥想不影响奖杯/成就；若要做全收集，建议关闭小游戏简化，否则部分互动可能无法正常计数。遇到进度异常时先检查是否漏点。",
          "sources": [
            { "title": "冥想点全收集 01", "author": "不才路人丁", "noteId": "6b0bc3b3000000000a0397df" },
            { "title": "实测第一章没有触发冥想不影响跳杯!", "author": "momo", "noteId": "6b078a67000000002203ac8a" }
          ]
        }
      ]
    },
    {
      "n": 2,
      "items": [
        {
          "id": "ch2-leaving-checklist",
          "kind": "must",
          "title": "离境前不可逆清单（退房前）",
          "body": "第2章节奏很快：进汽车旅馆6号房拿神秘手提箱后，旅馆内部会永久锁住，很多收集品、专属装备和属性上限会错过。关键节点是完成维吉任务后账户达到 $15,000、剧情约34%，解锁终章任务「退房」。建议开局和拿手提箱前各留一个独立手动存档，并把旅馆房间、租金、保险箱、隐藏支线、家庭储蓄都处理完再推进。",
          "missions": ["bil_motel"],
          "sources": [
            { "title": "第二章离境前清单！千万别错过！", "author": "夏季芭乐游戏测评", "noteId": "6b22d195000000000d0314e4" }
          ]
        },
        {
          "id": "ch2-motel-collectibles",
          "kind": "missable",
          "title": "旅馆收集、租金与家庭储蓄",
          "body": "退房前检查汽车旅馆5号房的5个收集品：维吉卡片、维克多棒球卡、布莱斯卡片和两本杂志。到门口ATM支付琳达的 $900 租金可赎回项链。手机 BuckMe 向家庭储蓄存入 $5,000 可额外获得 $2,000 奖励。",
          "missions": ["mtl_wake", "ft_motel_shop", "bil_motel"],
          "sources": [
            { "title": "第二章离境前清单！千万别错过！", "author": "夏季芭乐游戏测评", "noteId": "6b22d195000000000d0314e4" }
          ]
        },
        {
          "id": "ch2-safes",
          "kind": "tip",
          "title": "第2章保险箱密码",
          "body": "La Cescara 汽车旅馆：`6969`，可得消音武器 Scrapper VF-5C 和带氮气的 Firebug Dominator，适合拿来用摩西的免费登记名额；Kingpin 保龄球馆：`0300`；Brooks 船厂码头2楼：`6823`。",
          "sources": [
            { "title": "第二章离境前清单！千万别错过！", "author": "夏季芭乐游戏测评", "noteId": "6b22d195000000000d0314e4" }
          ]
        },
        {
          "id": "ch2-side-quests",
          "kind": "tip",
          "title": "5个隐藏支线与属性上限",
          "body": "第2章还有5个容易漏掉的隐藏支线：红灯屋、东侧湖边的蘑菇、黎明前的废弃车辆、Corsair Key 公共厕所传单、McKittrick 农场；完成后可提升生命/体力/专注上限。另有 UFO 绑架、健身房邀请、深夜车库派对等永久属性升级，详见第4章条目。",
          "sources": [
            { "title": "第二章离境前清单！千万别错过！", "author": "夏季芭乐游戏测评", "noteId": "6b22d195000000000d0314e4" },
            { "title": "开放世界容易错过的8个永久属性升级！", "author": "夏季芭乐游戏测评", "noteId": "6b1e6ef300000000150274fa" }
          ]
        },
        {
          "id": "ch2-moses-urus",
          "kind": "must",
          "title": "摩西免费登记与 Urus",
          "body": "解锁摩西后，免费登记名额很宝贵：可先去珍珠区窝点开走兰博基尼 Urus（6格后备箱、无警报、无追踪器），再找摩西登记；维修费较贵，有玩家反馈车被刮花后读档会消失，建议先存独立档。关于免费名额给谁，笔记评论有分歧（Urus 或爱国者等），按自己需求选。",
          "missions": ["com_mech_intr", "cti_mech_stfc"],
          "sources": [
            { "title": "第二章获得兰博基尼Urus（SUV跑车）", "author": "会爆炸的十一号电池", "noteId": "6b01933c000000002b034139" },
            { "title": "第二章可以登记最强的suv", "author": "青少年", "noteId": "6b0192b700000000250117da" }
          ]
        },
        {
          "id": "ch2-moses-money",
          "kind": "tip",
          "title": "摩西卖车开局资金（版本改动）",
          "body": "第2章开局可解锁摩西的免费车辆登记任务：按地图标记打车找到生锈的64艳妇，手动开到摩西处过场，免费喷漆并登记，再读档/开回摩西出售换启动资金（原笔记为 $14,600）。注意：评论反馈更新后价格改为约 $6,400，甚至摩西不再收购；仅首次免费登记有效，车辆需白天10点后刷新。以当前版本为准。",
          "missions": ["com_mech_intr", "cti_mech_stfc"],
          "sources": [
            { "title": "第二章开局利用摩西赚14600", "author": "会爆炸的十一号电池", "noteId": "6b018bfb000000002b03632b" }
          ]
        },
        {
          "id": "ch2-insurance",
          "kind": "tip",
          "title": "保险诈骗约 $10k",
          "body": "在城市 Eris 买鞋后进入员工专用区被赶出来，回家路上会遇到快递司机撞人/车辆起火，按提示拍照走保险流程；第2章第一晚收到约 $10k 赔偿短信。Jason 不能回复短信。",
          "sources": [
            { "title": "进第二章瞬间一万收入攻略", "author": "今天吃汉堡！！", "noteId": "6b09b4850000000001031400" }
          ]
        },
        {
          "id": "ch2-legendary-animals",
          "kind": "tip",
          "title": "4只传说动物",
          "body": "第2章用 Jason 找布雷特接狩猎任务，可找4只传说动物：巨型螃蟹（约 $20,250）、条纹野猪、体育场白化鳄鱼、稀有鳄鱼；用狙击枪可能损伤毛皮，巨型螃蟹会从屋梁跳下逃跑。狩猎支线非常耗时，但会奖励 AWM 狙击枪，且有玩家反馈长期忽略可能影响与露西亚的关系。",
          "missions": ["mtl_drive"],
          "sources": [
            { "title": "4只传说动物在哪？最贵一只 $28,250", "author": "游Qia", "noteId": "6b1e6c90000000000201e000" },
            { "title": "大家听我句劝 没开始狩猎的 别轻易开始", "author": "会爆炸的十一号电池", "noteId": "6b0c35af000000002a01ff0e" }
          ]
        },
        {
          "id": "ch2-arthur-hat",
          "kind": "missable",
          "title": "亚瑟帽子与隐藏车辆",
          "body": "「姐妹出游」后立刻手动存档：夜间去摊位/沙发位置找亚瑟帽子，若没看到就反复读档刷新；第一次错过摊位可能搬走不再出现（早晨不保证出现）。隐藏 Grotti Cheetah 的刷新与进度/读档有关（约39%/46%/62%说法不一），有玩家建议第3章开局后尽早关注。",
          "missions": ["mtl_drive"],
          "sources": [
            { "title": "关于隐藏古罗帝猎豹和亚瑟帽子", "author": "小红书玩家", "noteId": "6b0cf4c1000000002b005808" }
          ]
        },
        {
          "id": "ch2-widebody-dubsta",
          "kind": "missable",
          "title": "宽体迪布达与比利任务",
          "body": "有玩家进度约56%+、跳过比利任务（误以为是泥地竞速）后仍拿到了宽体版迪布达；比利任务在抢运钞车之后触发。宽体版不能改包围/轮毂，否则宽体效果会消失，只能改性能件；前保险杠有特殊件可能脱落。若错过，评论提到第3章还能拿到纯金大G（巴博斯套件+宽体）。",
          "missions": ["mtl_mud", "csc_drt_cnvy"],
          "sources": [
            { "title": "阴差阳错拿到了宽体版迪布达", "author": "大橘为重", "noteId": "6b155f4b000000001203f28b" }
          ]
        }
      ]
    },
    {
      "n": 3,
      "items": [
        {
          "id": "ch3-porsche-garage",
          "kind": "must",
          "title": "开局电脑谜题：保时捷718 + 车库",
          "body": "第3章新公寓玄关桌上拿狗牌，卧室床头柜狗画翻面查看再放回；用卧室电脑，密码提示在屏幕右下，依次输入 `muffins`、`queen`、`15`；打开私信滚动到未知号码并按提示截图/确认，退出电脑后右侧显示保险箱密码。到公寓附近车库输入 `92665`，获得保时捷718和车库，车辆自动登记，可卖 $14,750。有评论反馈先开别的车会导致车库打不开，建议先直接开走718。",
          "missions": ["clb_meet"],
          "sources": [
            { "title": "第三章一定要先做这个任务送车库", "author": "追风解说 V", "noteId": "6b2255be00000000290130d4" },
            { "title": "第三章必做的那些事", "author": "爱玩游戏的Nono", "noteId": "6b225def000000000b03a3a0" },
            { "title": "第三环前必做8件事！第4条最赚", "author": "夏季芭乐", "noteId": "6b1e22f1000000000902d082" }
          ]
        },
        {
          "id": "ch3-family-savings",
          "kind": "must",
          "title": "家庭储蓄 $100,000",
          "body": "第3章结束前向家庭储蓄存入 $100,000，可获约 $20,000 利息，并解锁全城车库8折；别把现金全存光，留够买装备和修车。部分笔记指出第4章再做收益/体验更差。",
          "missions": ["ban_final"],
          "sources": [
            { "title": "第三环前必做8件事！第4条最赚", "author": "夏季芭乐", "noteId": "6b1e22f1000000000902d082" },
            { "title": "第三章必做的那些事", "author": "爱玩游戏的Nono", "noteId": "6b225def000000000b03a3a0" }
          ]
        },
        {
          "id": "ch3-halifax",
          "kind": "missable",
          "title": "Halifax 选择与 1932 福特 Coupe",
          "body": "Halifax 相关任务中两次都选择信任他，否则会少后续任务；交出雕像后持续打 Halifax 电话直到接通，可触发约 $2,500 珠宝与1932福特Coupe支线，建议终章前完成。追 Halifax 到仓库时不要中途杀他，到达仓库即可拿到1932福特Coupe（登记 $21,900，可卖 $5,825）；即使最后杀不杀他都能拿到。",
          "sources": [
            { "title": "第三环前必做8件事！第4条最赚", "author": "夏季芭乐", "noteId": "6b1e22f1000000000902d082" },
            { "title": "1932福特Coupe古董车 主线容易错过", "author": "会爆炸的十一号电池", "noteId": "6b07311f0000000025011f36" },
            { "title": "第三章必做的那些事", "author": "爱玩游戏的Nono", "noteId": "6b225def000000000b03a3a0" }
          ]
        },
        {
          "id": "ch3-randy-wishlist",
          "kind": "must",
          "title": "Randy 心愿单与无损交车",
          "body": "Randy 心愿单共19辆车，完成后才会触发后续 Mamba GT 等任务；交付前保持车身无损有约 $7,500 车况奖励，冒烟/受损会拿不到。交车技巧：两人上车后让另一人「留在这里」，自己打车到交付点再让同伴「汇合」把车开来；或把车开到 Randy 店斜对面加油站修好再交。Randy 店附近没有冷却时间限制，偷车时动作要快避免警报。",
          "missions": ["cti_show_hath", "ao_show_l_exp"],
          "sources": [
            { "title": "第三章必做的那些事", "author": "爱玩游戏的Nono", "noteId": "6b225def000000000b03a3a0" },
            { "title": "（无标题）摩西偷车任务技巧", "author": "エマ", "noteId": "6b0efa3c000000002902759f" },
            { "title": "史诗3A愿望清单载具！8款稀有车点位报酬", "author": "夏季芭乐游戏测评", "noteId": "6b21e9d2000000000d030e42" }
          ]
        },
        {
          "id": "ch3-randy-rewards",
          "kind": "tip",
          "title": "Randy 最终奖励与高级追踪器",
          "body": "完成 Randy 全部心愿单后，他会来电送出 Pegassi Tempesta（佩嘉西风暴）+ 位于罪恶城机场北侧「国产木材」的车库；车可卖但车库保留。评论建议别卖车：操控和越野表现很好，保留原厂悬挂/轮胎。偷 Mamba GT 后会解锁高级追踪器；Mamba GT 难开，交车前先去加油站修好。",
          "missions": ["ao_show_l_exp"],
          "sources": [
            { "title": "兰迪任务最终奖励 兰博基尼飓风➕车库", "author": "会爆炸的十一号电池", "noteId": "6b0f08ff000000002f02e3d5" },
            { "title": "帮兰迪偷曼巴GT之后 高级追踪器会解锁", "author": "会爆炸的十一号电池", "noteId": "6b0ebd67000000003200f619" }
          ]
        },
        {
          "id": "ch3-daring-dad",
          "kind": "warning",
          "title": "大胆爸爸支线与大胆币",
          "body": "大胆爸爸支线里的大胆币最高约5.05，务必在高点卖出，否则可能全部亏没；第4章再做最终利润只有2万+，第3章做更划算。评论提到第4章 Y Hotel 还有另一个卖币骗局，注意别被骗。",
          "sources": [
            { "title": "大胆爸爸支线 大胆币5.05记得卖 不然全没", "author": "会爆炸的十一号电池", "noteId": "6b119f5f000000001600afda" }
          ]
        },
        {
          "id": "ch3-sena",
          "kind": "missable",
          "title": "雪娜出狱限时任务（完美结局）",
          "body": "雪娜来电的限时任务：去接她到男友家，对峙时选「不值得」劝阻她动手；随后帮派成员会杀男友并挟持雪娜，用专注/死眼快速击杀他们。这样雪娜能存活、不被重新关押。坏结局包括雪娜被杀或她杀死男友后再次入狱；不接电话任务会消失。",
          "sources": [
            { "title": "雪娜出狱任务 完美结局", "author": "会爆炸的十一号电池", "noteId": "6b0f12380000000022032be1" }
          ]
        },
        {
          "id": "ch3-armored-truck",
          "kind": "warning",
          "title": "运钞车与银行金库",
          "body": "第3章遇到运钞车时露西娅会让你跟上；不要在红绿灯处用黏弹直接炸车，会立刻触发警察。正常做法是一路跟到银行停稳后抢金库。第5章可反复刷：Yasmani 卖情报 $10k/条，跟运钞车进银行金库约 $2M/次；钱箱需二次爆炸才能拿标记钞票，缺少粉色粉末袋干扰器可能在逃跑时爆炸。",
          "sources": [
            { "title": "（无标题）运钞车与银行金库", "author": "whjejdnfnf", "noteId": "6b22a79f000000000901b848" }
          ]
        },
        {
          "id": "ch3-random-events",
          "kind": "tip",
          "title": "随机车祸与蒙蒂金手枪",
          "body": "公路上会遇到随机车祸（卡车撞NPC车）：把司机拉出来后可选择勒索拿钱，约1个游戏日后收到 $12,500 转账，随后短信再触发下一笔。蒙蒂任务把他打晕后目标提示离开，但可以返回房间拿走蒙蒂的金色传奇手枪。",
          "sources": [
            { "title": "第三章必做的那些事", "author": "爱玩游戏的Nono", "noteId": "6b225def000000000b03a3a0" }
          ]
        },
        {
          "id": "ch3-pre-final-save",
          "kind": "warning",
          "title": "终章前存档与存钱",
          "body": "第3章最终任务前：把现金存入家庭账户、在独立手动存档槽存档，并检查车库/心愿单/选择任务是否都已完成。评论提醒先做完所有车库、心愿单和选择类任务再进第4章。",
          "sources": [
            { "title": "第三环前必做8件事！第4条最赚", "author": "夏季芭乐", "noteId": "6b1e22f1000000000902d082" }
          ]
        }
      ]
    },
    {
      "n": 4,
      "items": [
        {
          "id": "ch4-before-ch5",
          "kind": "must",
          "title": "进第5章前先做完这7项",
          "body": "推完第4章、去前台拿酒店纸条前：1）保留约 $150,000 主线资金；2）解锁海岸区域高价值保险库；3）去 La Perle 喷漆店后巷领取剧情赠送的超跑/摩托 SFB 1000；4）终极版去 Y Hotel 码头领快艇和潜水装备；5）趁还能使用时逛701套房和泳池；6）备足护甲和战斗补给，后面有6–7个连续主线任务；7）离开前手动存档到独立槽位。",
          "sources": [
            { "title": "史诗3A进第5章别急！先做完这7项！", "author": "夏季芭乐游戏测评", "noteId": "6b21fca0000000000f031ac0" }
          ]
        },
        {
          "id": "ch4-battista",
          "kind": "missable",
          "title": "Y Hotel 入住当天的 Battista",
          "body": "第4章入住 Y Hotel 后从正门出去，会遇到抱怨酒店并要求你停车的 NPC；可直接开走他的限量涂装「狂热」（Pininfarina Battista），可卖约 $30k。评论提到之后 NPC 还会在酒店抱怨车被偷/要告酒店，错过入住当天可能无法再遇到。",
          "missions": ["mny_hotel"],
          "sources": [
            { "title": "匹西亚-龙门狂热/宾尼法利纳 Battista", "author": "会爆炸的十一号电池", "noteId": "6b0be977000000001f017173" }
          ]
        },
        {
          "id": "ch4-ultimate-edition",
          "kind": "tip",
          "title": "终极版奖励与假表支线",
          "body": "拿到空中别墅安全屋后、最终任务前，终极版玩家可在 B1 停车位找到法拉利超跑/95古罗帝珍贵猎豹；无需登记，撞毁会重生。普通版可通过隐藏任务获得；第4章假表支线「表面功夫」中敌人也会开一辆，可偷走卖掉。",
          "missions": ["clb_promo"],
          "sources": [
            { "title": "终极版奖励 法拉利超跑/95古罗帝珍贵猎豹", "author": "会爆炸的十一号电池", "noteId": "6b15a8a1000000000901f001" }
          ]
        },
        {
          "id": "ch4-randy-daring",
          "kind": "tip",
          "title": "Randy 高级追踪器与大胆爸爸收尾",
          "body": "继续做 Randy 心愿单（第4章可完成剩余车辆和 Mamba GT），触发高级追踪器解锁，最终奖励 Tempesta + 车库。大胆爸爸币若还没卖，记得在下跌前清仓；第4章最终利润只有2万+。",
          "missions": ["ao_show_l_exp"],
          "sources": [
            { "title": "帮兰迪偷曼巴GT之后 高级追踪器会解锁", "author": "会爆炸的十一号电池", "noteId": "6b0ebd67000000003200f619" },
            { "title": "大胆爸爸支线 大胆币5.05记得卖 不然全没", "author": "会爆炸的十一号电池", "noteId": "6b119f5f000000001600afda" }
          ]
        },
        {
          "id": "ch4-hidden-cars",
          "kind": "tip",
          "title": "约翰威克车、Thrax 与隐藏猎豹",
          "body": "John Wick 风格改装：到 Kelly County 谷仓开走破旧红色肌肉车（大机械增压+高尾翼），去 Capri 南侧/SW Tortoise Lake 改装店喷哑光深灰+引擎盖双条纹并拆尾翼。最快超跑 Thrax 藏在「No Flushers」隐藏任务：按1→10顺序用手机扫描 Vice Beach 地面标记，完成后去 HQ 拿密码，再到 Starfish Island 的 Sabal Circle 车库取车。隐藏 Grotti Cheetah 建议第3/4章尽早关注刷新。",
          "missions": ["clb_promo"],
          "sources": [
            { "title": "4步改装拿到约翰威克经典座驾！", "author": "夏季芭乐游戏测评", "noteId": "6b1e45fa00000000060262f7" },
            { "title": "最快超跑！Thrax真的好像Divo！", "author": "夏季芭乐游戏测评", "noteId": "6b1f499e000000001203909d" },
            { "title": "关于隐藏古罗帝猎豹和亚瑟帽子", "author": "小红书玩家", "noteId": "6b0cf4c1000000002b005808" }
          ]
        },
        {
          "id": "ch4-free-repair",
          "kind": "tip",
          "title": "读档免费修车与永久属性",
          "body": "手动存档后读档可免费修复当前车辆，评论还提到约 $10k 保险每天有3次免费维修。第4章健身训练弹窗会邀请你继续训练：默认拒绝/超时会永久失去力量上限4→5的机会，记得点接受。",
          "sources": [
            { "title": "读档免费修车 不要再去修车厂修车！", "author": "会爆炸的十一号电池", "noteId": "6b025f59000000001b01f075" },
            { "title": "开放世界容易错过的8个永久属性升级！", "author": "夏季芭乐游戏测评", "noteId": "6b1e6ef300000000150274fa" }
          ]
        }
      ]
    },
    {
      "n": 5,
      "items": [
        {
          "id": "ch5-before-push",
          "kind": "must",
          "title": "推进第5章前先清完支线",
          "body": "第5章会搬去一个不太舒服的住所，自由探索体验不如第4章；建议先把第4章的 Randy 心愿单、大胆爸爸、雪娜、隐藏车辆、终极版奖励和支线都做完，并在独立槽位手动存档再推主线。",
          "sources": [
            { "title": "史诗3A进第5章别急！先做完这7项！", "author": "夏季芭乐游戏测评", "noteId": "6b21fca0000000000f031ac0" },
            { "title": "终极版奖励 法拉利超跑/95古罗帝珍贵猎豹", "author": "会爆炸的十一号电池", "noteId": "6b15a8a1000000000901f001" }
          ]
        },
        {
          "id": "ch5-ultimate-car",
          "kind": "tip",
          "title": "终极版 B1 车位与最终任务前准备",
          "body": "终极版玩家在拿到空中别墅安全屋后、最终任务前，可去 B1 开走赠送的法拉利超跑/95古罗帝珍贵猎豹；无需登记，撞毁会重生。最终任务前确认护甲、弹药和独立存档都已准备好。",
          "missions": ["bil_pent"],
          "sources": [
            { "title": "终极版奖励 法拉利超跑/95古罗帝珍贵猎豹", "author": "会爆炸的十一号电池", "noteId": "6b15a8a1000000000901f001" }
          ]
        },
        {
          "id": "ch5-yasmani-intel",
          "kind": "tip",
          "title": "Yasmani 情报与运钞车金库刷钱",
          "body": "第5章 Yasmani 会卖情报，$10k/条；跟着运钞车进银行金库可拿约 $2M/次。钱箱需要二次爆炸才能拿到标记钞票；没有粉色粉末袋干扰器时逃跑阶段可能爆炸。注意：不要在红绿灯处直接炸运钞车。",
          "sources": [
            { "title": "（无标题）运钞车与银行金库", "author": "whjejdnfnf", "noteId": "6b22a79f000000000901b848" }
          ]
        },
        {
          "id": "ch5-missable-side",
          "kind": "warning",
          "title": "结局前确认可错过的支线",
          "body": "结局前再检查一遍容易错过的内容：雪娜完美结局、大胆爸爸币卖出、Randy 最终奖励与车库、Y Hotel 入住当天的 Battista、第3章公寓电脑车库等；部分内容错过就无法回头。想走圆满结局，前面章节的关键选择和支线尽量别漏。",
          "sources": [
            { "title": "雪娜出狱任务 完美结局", "author": "会爆炸的十一号电池", "noteId": "6b0f12380000000022032be1" },
            { "title": "大胆爸爸支线 大胆币5.05记得卖 不然全没", "author": "会爆炸的十一号电池", "noteId": "6b119f5f000000001600afda" },
            { "title": "兰迪任务最终奖励 兰博基尼飓风➕车库", "author": "会爆炸的十一号电池", "noteId": "6b0f08ff000000002f02e3d5" }
          ]
        }
      ]
    }
  ]
}
```
