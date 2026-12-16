# 章节攻略补充设计

## 目标

把从小红书整理的 GTA6 章节必做、易错过、注意事项补充到现有 `/guide/story` 页面，按章节展示，并保留来源与版本提示。

## 非目标

- 不修改 `public/data/story.json` 和 `scripts/import-data.ts` 的生成流程；`npm run data` 不应覆盖攻略内容。
- 不改任务标题、剧情概要、任务目标和失败条件。
- 不收录刷钱 BUG、存档复制等破坏游戏体验的内容。
- 不做小红书自动抓取或后台更新。

## 方案

采用独立数据文件：

1. 新增 `public/data/story-guide.json`，手工维护，按章节组织攻略条目。
2. `src/data/types.ts` 增加 `StoryGuideData`、`ChapterGuide`、`GuideItem`、`GuideSource` 类型。
3. `src/lib/data.ts` 增加 `loadStoryGuide()`。
4. `GuideStoryPage` 在章节标题与任务列表之间增加“本章必做与注意”区块；每条显示分类、标题、正文、可选关联任务和来源（作者 + 笔记标题 + noteId），页面顶部显示最后整理日期和“版本更新后可能变化”的提示。
5. `GuidePage` 的“章节攻略”副标题改为体现“任务、必做与注意事项”。

### 数据结构

```ts
type GuideKind = "must" | "missable" | "warning" | "tip";

interface GuideSource {
  title: string;
  author: string;
  noteId: string;
}

interface GuideItem {
  id: string;
  kind: GuideKind;
  title: string;
  body: string;
  missions?: string[];
  sources: GuideSource[];
}

interface ChapterGuide {
  n: number;
  items: GuideItem[];
}

interface StoryGuideData {
  updated: string;
  chapters: ChapterGuide[];
}
```

`kind` 对应中文标签：必做 / 易错过 / 注意 / 技巧。`missions` 关联 `story.json` 中的任务 id，用于显示“相关任务：…”。

### 内容范围

- 第 1 章：臭猿/柯克支线、冥想点说明。
- 第 2 章：离境前不可逆清单、保险箱密码、隐藏支线/属性上限、摩西免费登记与 Urus、开局资金与版本改动提示、保险诈骗、阿瑟帽子、传说动物、狩猎提示。
- 第 3 章：开局电脑谜题与 `92665` 车库、家庭储蓄 $100,000、Halifax 选择与后续、1932 福特 Coupe、Randy 心愿单与最终奖励、大胆爸爸币、雪娜完美结局、运钞车/金库注意、随机车祸等。
- 第 4 章：进第 5 章前 7 项清单、Y Hotel 入住当天 Battista、Randy 高级追踪器/最终奖励、John Wick 车与 Thrax 隐藏任务、隐藏 Grotti Cheetah 等。
- 第 5 章：第 5 章注意事项、终极版奖励车位、Yasmani 情报/运钞车金库、终章前支线与结局提示。

不确定或互相冲突的细节用谨慎措辞；价格、概率等版本相关数据标注“以当前版本为准”。

## 验收

- `/guide/story` 每章显示“本章必做与注意”条目，分类标签、正文、关联任务和来源清晰可读。
- 攻略数据独立于 `story.json`，运行 `npm run data` 不会丢失。
- 新增测试校验 `story-guide.json`：章节存在、任务 id 有效、条目 id 唯一、来源非空。
- `npm test` 和 `npm run build` 通过。
