export type PlatinumGroupId = "story" | "exploration" | "discovery";
export type PlatinumUnit = "count" | "money";

export type PlatinumAuto =
  | { kind: "categories"; ids: string[]; perCategoryTarget?: number }
  | { kind: "group"; groupId: string }
  | { kind: "cardSets"; groupId: string };

export interface PlatinumRequirement {
  id: string;
  group: PlatinumGroupId;
  zh: string;
  en: string;
  target: number;
  unit: PlatinumUnit;
  auto?: PlatinumAuto;
  note?: string;
}

export const PLATINUM_GROUPS: Record<PlatinumGroupId, string> = {
  story: "剧情与任务",
  exploration: "探索与活动",
  discovery: "发现",
};

export const PLATINUM_SOURCES = [
  {
    label: "PowerPyx GTA 6 100% checklist",
    url: "https://www.powerpyx.com/gta-6-100-completion-guide/",
  },
  { label: "六星通缉 100% 清单", url: "https://6star.tw/cn/guides/collectibles" },
];

export const PLATINUM_REQUIREMENTS: PlatinumRequirement[] = [
  { id: "story", group: "story", zh: "剧情通关", en: "Story complete", target: 1, unit: "count" },
  { id: "optional-tasks", group: "story", zh: "支线任务", en: "Optional tasks", target: 100, unit: "count" },
  { id: "gang-ops", group: "story", zh: "帮派据点", en: "Gang operations", target: 39, unit: "count" },
  {
    id: "bank-jobs",
    group: "story",
    zh: "银行抢案",
    en: "Bank jobs",
    target: 22,
    unit: "count",
    auto: { kind: "categories", ids: ["native_region_banks", "big_banks"] },
  },
  {
    id: "payday",
    group: "story",
    zh: "发薪日贷款",
    en: "Payday loans",
    target: 7,
    unit: "count",
    auto: { kind: "categories", ids: ["native_region_payday_loans"] },
  },
  { id: "smash-grabs", group: "story", zh: "砸店抢劫", en: "Smash and grabs", target: 34, unit: "count" },
  { id: "stick-ups", group: "story", zh: "持枪抢劫", en: "Stick-ups", target: 50, unit: "count" },
  { id: "fence-narcotics", group: "story", zh: "销赃：毒品", en: "Fence: narcotics", target: 100000, unit: "money" },
  { id: "fence-jewelry", group: "story", zh: "销赃：珠宝", en: "Fence: jewelry", target: 100000, unit: "money" },
  { id: "fence-marked-bills", group: "story", zh: "销赃：标记钞票", en: "Fence: marked bills", target: 250000, unit: "money" },
  { id: "fence-vehicles", group: "story", zh: "销赃：载具", en: "Fence: vehicles", target: 200000, unit: "money" },
  { id: "vaults", group: "story", zh: "金库", en: "Vaults", target: 8, unit: "count" },
  { id: "kenton", group: "exploration", zh: "肯顿宝物", en: "Kenton relics", target: 5, unit: "count" },
  {
    id: "card-sets",
    group: "exploration",
    zh: "收藏卡套",
    en: "Card sets",
    target: 15,
    unit: "count",
    auto: { kind: "cardSets", groupId: "collectible_cards" },
    note: "18 套中完成 15 套即达标，按整套计数",
  },
  {
    id: "waink",
    group: "exploration",
    zh: "WAiNK 收集",
    en: "WAiNK collectibles",
    target: 100,
    unit: "count",
    auto: {
      kind: "categories",
      ids: [
        "native_waink_landmarks",
        "native_waink_curiosities",
        "native_waink_sculptures",
        "native_waink_peewees_billboards",
        "native_waink_no_flusher_tags",
      ],
    },
  },
  {
    id: "underwater",
    group: "exploration",
    zh: "水下发现",
    en: "Underwater discoveries",
    target: 33,
    unit: "count",
    auto: { kind: "categories", ids: ["native_underwater_discoveries"] },
  },
  { id: "books", group: "exploration", zh: "书籍与杂志", en: "Books and magazines", target: 30, unit: "count" },
  {
    id: "meditations",
    group: "exploration",
    zh: "冥想",
    en: "Meditations",
    target: 15,
    unit: "count",
    auto: { kind: "categories", ids: ["native_meditations"] },
    note: "地图现有 11 个点位，目标 15，手动补足",
  },
  {
    id: "flamingos",
    group: "exploration",
    zh: "火烈鸟",
    en: "Cocaine flamingos",
    target: 100,
    unit: "count",
    auto: { kind: "categories", ids: ["native_cocaine_flamingos"] },
  },
  {
    id: "playlists",
    group: "exploration",
    zh: "特殊播放清单",
    en: "Unique playlists",
    target: 2,
    unit: "count",
    auto: { kind: "categories", ids: ["native_unique_playlists"] },
  },
  { id: "styles", group: "exploration", zh: "服装风格", en: "Styles", target: 70, unit: "count" },
  { id: "races", group: "exploration", zh: "竞速", en: "Races", target: 30, unit: "count" },
  { id: "race-gold", group: "exploration", zh: "竞速金牌", en: "Race gold medals", target: 10, unit: "count" },
  { id: "shooting-gold", group: "exploration", zh: "靶场金牌", en: "Shooting range gold", target: 42, unit: "count" },
  { id: "videogames", group: "exploration", zh: "游戏机台", en: "Video games", target: 4, unit: "count" },
  { id: "pool", group: "exploration", zh: "台球", en: "Pool", target: 5, unit: "count" },
  { id: "minigolf", group: "exploration", zh: "迷你高尔夫", en: "Mini golf", target: 2, unit: "count" },
  {
    id: "basketball",
    group: "exploration",
    zh: "篮球",
    en: "Basketball",
    target: 90,
    unit: "count",
    auto: { kind: "categories", ids: ["native_world_basketball_hoops"] },
  },
  { id: "drone", group: "exploration", zh: "无人机计时赛", en: "Drone time trials", target: 42, unit: "count" },
  {
    id: "stunts",
    group: "exploration",
    zh: "飞车特技",
    en: "Stunt jumps",
    target: 300,
    unit: "count",
    auto: { kind: "group", groupId: "stunts" },
    note: "全特技组 397 个点位，目标 300",
  },
  { id: "challenges", group: "exploration", zh: "挑战", en: "Challenges", target: 70, unit: "count" },
  { id: "bret", group: "exploration", zh: "Bret 标靶", en: "Bret targets", target: 15, unit: "count" },
  { id: "vehicles", group: "discovery", zh: "载具扫描", en: "Vehicles scanned", target: 200, unit: "count" },
  { id: "weapons", group: "discovery", zh: "标准武器", en: "Standard weapons", target: 50, unit: "count" },
  { id: "animals", group: "discovery", zh: "动物", en: "Animals", target: 100, unit: "count" },
];

export const PLATINUM_TOTAL = PLATINUM_REQUIREMENTS.length;
