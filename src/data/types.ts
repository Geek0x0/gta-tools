// Shapes of the generated files under public/data/ (written by scripts/import-data.ts).

export type PlaceSource = "gtavimap" | "gtadb";

export interface PlacesData {
  /** Date (YYYY-MM-DD) of the GTAVIMap snapshot the points were built from. */
  snapshot: string;
  groups: PlaceGroup[];
  points: PlacePoint[];
  /** Category ids that make up the treasure-hunt set, sorted. */
  treasureCategories?: string[];
}

export interface PlaceGroup {
  id: string;
  en: string;
  zh: string;
  /** Marker colour (hex). */
  color: string;
  /** Categories of this group are enabled on the map on first visit. */
  defaultOn: boolean;
  categories: PlaceCategory[];
}

export interface PlaceCategory {
  id: string;
  en: string;
  zh: string;
  count: number;
  /** Points of this category can be ticked as found (unless a point overrides it with `tr`). */
  track: boolean;
  /** Internal vehicle spawn categories stay out of the map layer list. */
  hidden?: boolean;
}

export interface PlacePoint {
  /** Stable upstream key. */
  k: string;
  /** Category id. */
  c: string;
  /** Display name: Chinese when a translation exists, otherwise English. */
  n: string;
  /** English name, only when it differs from `n`. */
  e?: string;
  /** Game metres, +x east. */
  x: number;
  /** Game metres, +y north. */
  y: number;
  /** District, largest area first, joined with " · ". */
  a?: string;
  /** Description (e.g. a safe's code text). */
  d?: string;
  /** Location hint for collectibles. */
  h?: string;
  /** Keypad door code. */
  code?: string;
  /** Checklist labels, e.g. the challenge of a stunt jump. */
  cl?: string[];
  /** Link to a screenshot hosted by the source. */
  p?: string;
  /** Overrides the category's `track` for this point. */
  tr?: boolean;
  s: PlaceSource;
}

export type Character = "J" | "L";

export interface CatalogData {
  /** Game build the catalog was decoded from. */
  build: string;
  clothing: ClothingItem[];
  barber: BarberItem[];
  tattoos: TattooItem[];
}

export interface ClothingItem {
  id: string;
  en: string;
  zh: string;
  /** Section id from catalog-taxonomy.json. */
  sec: string;
  /** Sub-category id from catalog-taxonomy.json, "other" when unknown. */
  sub: string;
  v: ClothingVariant[];
}

export interface ClothingVariant {
  /** Item hash, e.g. "0x0008A1AE". */
  id: string;
  /** Colour/variant name, "" when the item has a single unnamed variant. */
  en: string;
  zh: string;
  /** Price in dollars. */
  p: number | null;
  /** Inferred from item tags; null when unknown. */
  ch: Character | null;
  /** Colour family ids from catalog-taxonomy.json `colors`, derived from the variant name. */
  col?: string[];
  /** The game's own colour swatch for this variant, "#RRGGBB". */
  sw?: string;
}

export interface BarberItem {
  id: string;
  en: string;
  zh: string;
  /** Category id from catalog-taxonomy.json. */
  cat: string;
  /** Sub-category id from catalog-taxonomy.json `barber.subs`, "other" when unknown. */
  sub: string;
  p: number | null;
  /** From the shop menu the item sits in, else inferred from item tags; null when unknown. */
  ch: Character | null;
  /** The game's own swatch colours (hair colours, make-up, nails): base colour first, then its overlay colours, "#RRGGBB". */
  sw?: string[];
}

export interface TattooItem {
  id: string;
  en: string;
  zh: string;
  /** Body part id from catalog-taxonomy.json. */
  part: string;
  v: TattooVariant[];
}

export interface TattooVariant {
  id: string;
  /** "Outline" | "Shaded" | "Colored", null for single-version tattoos. */
  type: string | null;
  p: number;
}

export interface GangsData {
  gangs: Gang[];
}

export interface Gang {
  /** Gang name as the game's Progress menu gives it. */
  en: string;
  zh: string;
  ops: GangOp[];
}

export interface GangOp {
  id: string;
  en: string;
  zh: string;
  desc: string;
  /** Number of key valuables to find there, when the menu lists one. */
  valuables: number | null;
  /** Key of the matching PlacePoint, null when no position is known. */
  place: string | null;
}

export interface CheatsData {
  cheats: Cheat[];
}

export interface Cheat {
  id: string;
  /** Category id from catalog-taxonomy.json `cheats.categories`. */
  cat: string;
  en: string;
  zh: string;
  effect: string;
  /** D-pad sequence: "Up" | "Down" | "Left" | "Right". */
  dpad: string[];
  /** How the cheat is unlocked (English; inferred upstream from the unlock rule). */
  unlock: string;
}

export interface AnimalsData {
  animals: Animal[];
}

export interface Animal {
  /** Also the image name: /img/animals/<id>.webp */
  id: string;
  en: string;
  zh: string;
  desc: string;
  /** Group id from catalog-taxonomy.json `animals.groups`. */
  g: string;
  cls?: string;
  weapon?: string;
  hab?: string[];
  size?: string;
}

export type CollectionType = "all" | "rare" | "limited" | "easter_egg" | "gang" | "street";
export type VehicleCategory = Exclude<CollectionType, "all">;

export interface VehicleTypeGroup {
  label: string;
  types: string[];
}

export interface CollectionTypeOption {
  id: CollectionType;
  label: string;
}

export interface VehicleQuote {
  /** Source label, e.g. "Reddit" or "B站". */
  p?: string;
  /** Quote text. */
  t: string;
  /** Optional source URL. */
  u?: string;
}

export interface Vehicle {
  id: string;
  en: string;
  zh: string;
  base?: string;
  modelZh?: string;
  cat: VehicleCategory;
  alsoBase?: boolean;
  types: string[];
  style?: string;
  /** Image filename under /img/vehicles/; undefined when no source or fallback image resolves (e.g. street-surfer). */
  pic?: string;
  realModel?: {
    name: string;
    zh?: string;
    aliases?: string[];
    sources?: string | string[];
    disputed?: boolean;
    path?: string;
    [key: string]: unknown;
  };
  aliases?: string[];
  variantFeature?: string;
  photoSource?: string;
  photoBase?: string;
  standoutSet?: string;
  region?: string;
  area?: string;
  region_zh?: string;
  area_zh?: string;
  loc_zh?: string;
  unlock?: string;
  rec?: string;
  egg?: string;
  findTip?: { title?: string; steps?: string[]; url?: string; mapUrl?: string };
  quotes?: VehicleQuote[];
  source?: string;
  mapSource?: string;
  drivetrain?: string;
  enginePosition?: string;
  engineBasis?: string;
  engineNote?: string;
  realModelNote?: string;
  drivingSource?: string;
  modTest?: { shop?: string; note?: string; source?: string; url?: string };
  sell_range?: number[];
  reg?: number[];
  seats?: number;
  storage?: number;
  chan?: string;
  tracker?: string;
  speed?: number;
  accel?: number;
  catalogRank?: number;
  asphalt?: number;
  offroad?: number;
  asphaltHandling?: number;
  offroadHandling?: number;
  strength?: number;
  asphaltGameta?: number;
  x?: number;
  y?: number;
  [key: string]: unknown;
}

export interface VehiclesData {
  types: string[];
  typeGroups: VehicleTypeGroup[];
  collectionTypes: CollectionTypeOption[];
  vehicles: Vehicle[];
}

export interface WeaponsData {
  weapons: Weapon[];
  equipment: Equipment[];
}

export interface Weapon {
  /** Also the image name: /img/weapons/<id>.webp */
  id: string;
  en: string;
  zh: string;
  desc: string;
  /** Group id from catalog-taxonomy.json `weapons.groups`. */
  g: string;
  /** Ratings 0-10 in the order of `weapons.ratingKeys`; null when the game lists none. */
  r: number[] | null;
  /** Acquisition details from scripts/spec/weapons-acquisition.json. */
  acq?: WeaponAcquisition;
}

export type WeaponAcquisitionKind = "buy" | "found" | "taken" | "base" | "gift" | "mission";
export type WeaponAcquisitionConfidence = "game" | "verified" | "single" | "curated";

export interface WeaponAcquisition {
  kind: WeaponAcquisitionKind;
  price: number | null;
  priceNote?: string;
  unlock: string;
  whereZh: string;
  /** https://… URLs or the token game:shop_items. */
  sources: string[];
  confidence: WeaponAcquisitionConfidence;
  missable?: boolean;
}

export interface WeaponAcquisitionOverlay {
  snapshot: string;
  weapons: Record<string, WeaponAcquisition>;
}

export interface Equipment {
  id: string;
  en: string;
  zh: string;
  desc: string;
}

export interface StoryData {
  chapters: Chapter[];
}

export interface Chapter {
  n: number;
  /** Chapter name (English only; the game text has no Chinese chapter titles). */
  en: string;
  missions: Mission[];
}

export interface Mission {
  id: string;
  en: string;
  zh: string;
  /** The game's own story-recap text. */
  desc: string;
  /** Objective lines in script order. */
  obj?: string[];
  /** Fail-condition lines. */
  fail?: string[];
}

export type GuideKind = "must" | "missable" | "warning" | "tip";

export interface GuideSource {
  title: string;
  author: string;
  /** Xiaohongshu note id, when the source is a player note. */
  noteId?: string;
  /** Public guide URL, when the source is a website. */
  url?: string;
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

export interface RegionsData {
  regions: Region[];
}

export interface Region {
  en: string;
  zh: string;
  x: number;
  y: number;
  /** Show from this map zoom. */
  z0: number;
  /** Hide above this map zoom. */
  z1?: number;
  lv?: "major" | "regional";
}

export interface StoresData {
  stores: Store[];
}

export interface Store {
  id: string;
  en: string;
  zh: string;
  /** Chain name (Chinese when the game text has one); stores of one chain share it. */
  brand: string;
  /** Type id from catalog-taxonomy.json `stores.types`. */
  type: string;
  x: number;
  y: number;
  /** Key of the matching PlacePoint, null when none is close enough. */
  place: string | null;
  /** Shelf (shop menu) categories the store stocks. */
  cats: string[];
  a?: string;
}

export interface ProgressIndexData {
  snapshot: string;
  /** Category id -> trackable point keys, in places.json order. */
  trackable: Record<string, string[]>;
  /** All ownable IDs: clothing variants, barber items, tattoo variants. */
  ownable: string[];
}

export type SearchDocType = "p" | "c" | "l" | "b" | "t" | "v" | "w" | "a" | "x";

/** [type, name, en, group, route, aliases] */
export type SearchDoc = [SearchDocType, string, string, string, string, string];

export interface SearchIndexData {
  version: 1;
  snapshot: string;
  docs: SearchDoc[];
}
