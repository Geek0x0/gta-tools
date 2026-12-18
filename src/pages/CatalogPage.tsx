import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import taxonomy from "../../scripts/spec/catalog-taxonomy.json";
import clothingImagesSpec from "../../scripts/spec/clothing-images.json";
import { VcCredit } from "../components/VcCredit";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { Icon } from "../components/icons";
import type { IconName } from "../components/icons";
import { MapTargetLink } from "../components/MapTargetLink";
import { MediaImage } from "../components/MediaImage";
import { OwnedToggle, Paged, Price, SignLabel, Tabs, TabLayout, useLimit } from "../components/ui";
import type { FilterGroup } from "../components/ui";
import type { BarberItem, CatalogData, Character, ClothingItem, PlacesData, Store, TattooItem } from "../data/types";
import { loadCatalog, loadPlaces, loadStores, useAsync } from "../lib/data";
import { BARBER_TARGET, TATTOO_TARGET, clothingTarget } from "../lib/catalogMap";
import { catalogTabDataNeeds } from "../lib/catalogRoute";
import { TATTOO_IMAGE_MISSING, localBarberSrc, localTattooSrc } from "../lib/catalogImages";
import type { MapTarget } from "../lib/catalogMap";
import { chipBackground, iconInk } from "../lib/color";
import { useItemParam } from "../lib/deepLink";
import { useNavState } from "../lib/navState";
import { showEn } from "../lib/places";
import { variantLabels } from "../lib/tattoo";
import { setOwnedMany, toggleOwned, useProgress } from "../lib/store";
import { buildVcIndex, itemThumb, loadVcClothing, variantImage } from "../lib/vicecity";
import type { VcIndex } from "../lib/vicecity";
import { AnimalsTab, StoresTab, WeaponsTab } from "./CatalogTabs";
import { VehiclesTab } from "./VehiclesTab";

const TABS = [
  ["clothing", "服饰"],
  ["watches", "手表"],
  ["barber", "发型妆容"],
  ["tattoos", "纹身"],
  ["vehicles", "载具"],
  ["weapons", "武器"],
  ["animals", "动物"],
  ["stores", "服装店"],
] as const;
const OWN_DATA_TABS = ["vehicles", "weapons", "animals", "stores"];
const CHAR_NAME: Record<Character, string> = { J: "Jason", L: "Lucia" };
const SECTION_ICON: Record<string, IconName> = {
  tops: "top",
  bottoms: "bottom",
  onepiece: "onepiece",
  footwear: "shoe",
  accessories: "accessory",
};

type Sort = "default" | "asc" | "desc";
type ChFilter = "all" | Character;

function matchesQuery(q: string, ...names: string[]): boolean {
  const s = q.trim().toLowerCase();
  return !s || names.some((n) => n.toLowerCase().includes(s));
}

function chPasses(filter: ChFilter, chs: (Character | null)[]): boolean {
  return filter === "all" || chs.some((c) => c === filter || c === null);
}

const ALL = { id: "all", label: "全部" };

export function CatalogPage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const catalogState = useAsync(loadCatalog);
  const needs = catalogTabDataNeeds(tab ?? "");
  const placesState = useAsync(needs.places ? loadPlaces : null);
  const storesState = useAsync(needs.stores ? loadStores : null);
  if (!tab || !TABS.some(([id]) => id === tab)) return <Navigate to="/catalog" replace />;
  const own = OWN_DATA_TABS.includes(tab);
  const catalog = catalogState.data;
  const places = placesState.data;
  const stores = storesState.data;
  let body: ReactNode;
  if (!own) {
    if (catalogState.loading) body = <LoadingState />;
    else if (catalogState.error) body = <ErrorState onRetry={catalogState.retry} />;
    else if (needs.places && placesState.loading) body = <LoadingState />;
    else if (needs.places && placesState.error) body = <ErrorState onRetry={placesState.retry} />;
    else if (needs.stores && storesState.loading) body = <LoadingState />;
    else if (needs.stores && storesState.error) body = <ErrorState onRetry={storesState.retry} />;
    else if (!catalog) body = <LoadingState />;
    else if (needs.places && !places) body = <LoadingState />;
    else if (needs.stores && !stores) body = <LoadingState />;
    else body = <TabBody key={tab} tab={tab} data={catalog} places={places} stores={stores?.stores ?? null} />;
  } else if (needs.places && placesState.loading) body = <LoadingState />;
  else if (needs.places && placesState.error) body = <ErrorState onRetry={placesState.retry} />;
  else if (needs.places && !places) body = <LoadingState />;
  else if (tab === "vehicles") body = <VehiclesTab places={places} />;
  else if (tab === "weapons") body = <WeaponsTab />;
  else if (tab === "animals") body = <AnimalsTab places={places} />;
  else body = <StoresTab />;

  return (
    <div className="page wide">
      <Link to="/catalog" className="back">
        <Icon name="chevron" size={16} className="flip" />
        图鉴
      </Link>
      <Tabs value={tab} onChange={(id) => navigate(`/catalog/${id}`)} options={TABS.map(([id, label]) => ({ id, label }))} />
      {body}
    </div>
  );
}

function TabBody({
  tab,
  data,
  places,
  stores,
}: {
  tab: string;
  data: CatalogData;
  places: PlacesData | null;
  stores: Store[] | null;
}) {
  if (tab === "clothing") return <ClothingTab items={data.clothing} places={places} stores={stores} />;
  if (tab === "watches")
    return <ClothingTab items={data.clothing} fixed={{ sec: "accessories", sub: "watches" }} places={places} stores={stores} />;
  if (tab === "barber") return <BarberTab items={data.barber} />;
  return <TattooTab items={data.tattoos} />;
}

function Badge({ ch }: { ch: Character | null }) {
  return ch ? <span className="badge num">{CHAR_NAME[ch]}</span> : null;
}

function useVcIndex(): VcIndex | null {
  const [index, setIndex] = useState<VcIndex | null>(null);
  useEffect(() => {
    loadVcClothing().then((list) => setIndex(list ? buildVcIndex(list) : null));
  }, []);
  return index;
}

function useOwned(): Set<string> {
  const { owned } = useProgress();
  return useMemo(() => new Set(owned), [owned]);
}

function ColorDot({ hex }: { hex: string | null }) {
  return <span className={`color-dot${hex ? "" : " pattern"}`} style={hex ? { background: hex } : undefined} />;
}

type ClothingImageSource = string | Record<string, string>;
const CLOTHING_IMAGES = clothingImagesSpec as Record<string, Record<string, ClothingImageSource>>;

function localWatchSrc(id: string | undefined): string | null {
  return id ? `/img/watches/${id}.webp` : null;
}

function localClothingSrc(
  itemEn: string,
  variantEn: string | undefined,
  id: string | undefined,
  ch: Character | null | undefined,
): string | null {
  if (!id || !variantEn) return null;
  const source = CLOTHING_IMAGES[itemEn]?.[variantEn];
  if (!source) return null;
  const url =
    typeof source === "string"
      ? source
      : ((ch ? source[ch] : undefined) ?? source.J ?? source.L ?? Object.values(source)[0]);
  return url ? `/img/clothing/${id}.webp` : null;
}

function Visual({
  src,
  fallbackSrc,
  sec,
  sub,
  col,
  sw,
  size,
}: {
  src: string | null;
  fallbackSrc?: string | null;
  sec: string;
  sub: string;
  col?: string;
  sw?: string;
  size: "sm" | "lg" | "card";
}) {
  const color = taxonomy.colors.find((c) => c.id === col);
  const icon: IconName = sub === "watches" ? "watch" : (SECTION_ICON[sec] ?? "accessory");
  const style = sw
    ? { background: `color-mix(in srgb, ${sw} 60%, var(--surface-2))`, color: iconInk(sw) }
    : color?.hex
      ? { background: `color-mix(in srgb, ${color.hex} 18%, var(--surface-2))` }
      : undefined;
  const fallbackNode = (
    <div className={`visual ${size} swatch-tile${!sw && col && !color?.hex ? " pattern" : ""}`} style={style}>
      <Icon name={icon} size={size === "sm" ? 28 : size === "card" ? 36 : 48} />
    </div>
  );
  if (!src) return fallbackNode;
  return (
    <MediaImage
      className={`visual ${size}`}
      src={src}
      fallbackSrc={fallbackSrc}
      loading="lazy"
      alt=""
      fallback={fallbackNode}
    />
  );
}

function LocalThumb({ src, fallback }: { src: string | null; fallback?: ReactNode }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (src && !failed) {
    return <img className="visual sm" src={src} loading="lazy" alt="" onError={() => setFailed(true)} />;
  }
  return fallback ? <>{fallback}</> : null;
}

function tattooThumbSrc(item: TattooItem): string | null {
  for (const type of ["Colored", "Shaded", "Outline"]) {
    const v = item.v.find((v) => v.type === type && !TATTOO_IMAGE_MISSING.has(v.id));
    if (v) return localTattooSrc(v.id);
  }
  return localTattooSrc(item.v.find((v) => !TATTOO_IMAGE_MISSING.has(v.id))?.id);
}

function ClothingTab({
  items,
  fixed,
  places,
  stores,
}: {
  items: ClothingItem[];
  fixed?: { sec: string; sub: string };
  places: PlacesData | null;
  stores: Store[] | null;
}) {
  const ownedSet = useOwned();
  const [query, setQuery] = useNavState("query", "");
  const [ch, setCh] = useNavState<ChFilter>("ch", "all");
  const [unowned, setUnowned] = useNavState("unowned", false);
  const [sec, setSec] = useNavState("sec", "all");
  const [sub, setSub] = useNavState("sub", "all");
  const [sort, setSort] = useNavState<Sort>("sort", "default");
  const [color, setColor] = useNavState("color", "all");
  const [openId, setOpenId] = useNavState<string | null>("open", null);
  const { item, setItem, clearItem } = useItemParam();
  const open = items.find((it) => it.id === openId) ?? null;
  const openTarget = open && places && stores ? clothingTarget(open, places, stores) : null;
  const vc = useVcIndex();

  const openItem = (id: string) => {
    setOpenId(id);
    setItem(id);
  };
  const closeItem = () => {
    setOpenId(null);
    clearItem();
  };

  // The URL is the single source of truth: no item means no open detail, and an
  // item param always wins over the per-entry open nav state.
  useEffect(() => {
    if (!item) {
      setOpenId((current) => (current === null ? current : null));
      return;
    }
    if (!items.some((it) => it.id === item)) {
      clearItem();
      return;
    }
    setOpenId((current) => (current === item ? current : item));
  }, [item, items, clearItem, setOpenId]);

  const activeSec = fixed?.sec ?? (sec === "all" ? null : sec);
  const activeSub = fixed?.sub ?? (sub === "all" ? null : sub);
  const subs = activeSec
    ? [...(taxonomy.clothing.subs[activeSec as keyof typeof taxonomy.clothing.subs] ?? []), taxonomy.clothing.otherSub]
    : [];

  const matching = (it: ClothingItem) => (color === "all" ? it.v : it.v.filter((v) => v.col?.includes(color)));
  const list = useMemo(() => {
    const out = items.filter(
      (it) =>
        (!activeSec || it.sec === activeSec) &&
        (!activeSub || it.sub === activeSub) &&
        matchesQuery(query, it.zh, it.en) &&
        chPasses(ch, it.v.map((v) => v.ch)) &&
        (color === "all" || it.v.some((v) => v.col?.includes(color))) &&
        (!unowned || it.v.some((v) => !ownedSet.has(v.id))),
    );
    if (sort === "default") return out;
    const sign = sort === "asc" ? 1 : -1;
    const lowest = (it: ClothingItem) => {
      const ps = matching(it).map((v) => v.p).filter((p): p is number => p != null);
      return ps.length ? Math.min(...ps) : null;
    };
    return out
      .map((it) => ({ it, p: lowest(it) }))
      .sort((a, b) => (a.p === null ? 1 : 0) - (b.p === null ? 1 : 0) || (a.p === null || b.p === null ? 0 : sign * (a.p - b.p)))
      .map((x) => x.it);
  }, [items, activeSec, activeSub, query, ch, color, unowned, ownedSet, sort]);
  const [limit, more] = useLimit(JSON.stringify([query, ch, unowned, sec, sub, color, sort]));

  const groups: FilterGroup[] = [];
  if (!fixed) {
    groups.push({
      id: "sec",
      label: "分类",
      value: sec,
      onChange: (id) => {
        setSec(id);
        setSub("all");
      },
      options: [ALL, ...taxonomy.clothing.sections.map((s) => ({ id: s.id, label: s.zh }))],
    });
    if (sec !== "all") {
      groups.push({ id: "sub", label: "子类", value: sub, onChange: setSub, options: [ALL, ...subs.map((s) => ({ id: s.id, label: s.zh }))] });
    }
  }
  groups.push(
    {
      id: "color",
      label: "颜色",
      value: color,
      onChange: setColor,
      options: [
        { id: "all", label: "全部颜色" },
        ...taxonomy.colors.map((c) => ({ id: c.id, label: c.zh, icon: <ColorDot hex={c.hex} /> })),
      ],
    },
    {
      id: "ch",
      label: "角色",
      value: ch,
      onChange: (id) => setCh(id as ChFilter),
      options: [ALL, { id: "J", label: "Jason" }, { id: "L", label: "Lucia" }],
    },
    {
      id: "sort",
      label: "排序",
      sort: true,
      value: sort,
      onChange: (id) => setSort(id as Sort),
      options: [
        { id: "default", label: "默认" },
        { id: "asc", label: "价格从低到高" },
        { id: "desc", label: "价格从高到低" },
      ],
    },
  );

  return (
    <TabLayout
      filters={{
        search: query,
        onSearch: setQuery,
        groups,
        toggles: [{ id: "unowned", label: "只看未拥有", checked: unowned, onChange: setUnowned }],
        resultCount: list.length,
      }}
      detail={{
        content: open && <ClothingDetail item={open} color={color} vc={vc} ownedSet={ownedSet} />,
        actions: open && <ClothingActions item={open} ownedSet={ownedSet} target={openTarget} />,
        onClose: closeItem,
        label: "服饰详情",
      }}
    >
      <Paged items={list} limit={limit} onMore={more} className="grid grid-v">
        {(it) => {
          const vs = matching(it);
          const own = vs.filter((v) => ownedSet.has(v.id)).length;
          const chSel = ch === "all" ? null : ch;
          const local =
            it.sub === "watches"
              ? localWatchSrc(vs[0]?.id)
              : localClothingSrc(it.en, vs[0]?.en, vs[0]?.id, vs[0]?.ch);
          const src =
            (vc
              ? (color !== "all" &&
                  (variantImage(vc, it.en, vs[0].en, vs[0].ch) ?? local)) ||
                itemThumb(vc, it.en, chSel) ||
                local
              : null) || local;
          return (
            <button
              key={it.id}
              className={`card card-v${open?.id === it.id ? " selected" : ""}`}
              onClick={() => (open?.id === it.id ? closeItem() : openItem(it.id))}
            >
              <Visual src={src} fallbackSrc={local} sec={it.sec} sub={it.sub} col={vs[0]?.col?.[0]} sw={vs[0]?.sw} size="card" />
              <span className="card-body">
                <strong className="card-name clamp-2">{it.zh}</strong>
                {showEn(it.zh, it.en) && <span className="en clamp-1">{it.en}</span>}
                <Price values={vs.map((v) => v.p)} />
                <span className="dots">
                  {[...new Set(vs.map((v) => v.sw).filter((c): c is string => !!c))].slice(0, 7).map((c) => (
                    <i key={c} className="sw-dot" style={{ background: c }} />
                  ))}
                </span>
                <span className="muted fine">
                  <span className="num">{vs.length}</span> 色{own > 0 && <> · 已拥有 <span className="num">{own}</span></>}
                </span>
              </span>
            </button>
          );
        }}
      </Paged>
      <VcCredit
        vc={!!vc}
        leonida
        viData
        watch={activeSub === "watches" || activeSub === null}
        clothing={activeSub !== "watches"}
      />
    </TabLayout>
  );
}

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

function ClothingDetail({
  item,
  color,
  vc,
  ownedSet,
}: {
  item: ClothingItem;
  color: string;
  vc: VcIndex | null;
  ownedSet: Set<string>;
}) {
  const first = item.v[0];
  const localHeroVariant =
    item.sub === "watches"
      ? first
      : item.v.find((v) => localClothingSrc(item.en, v.en, v.id, v.ch));
  const localHero =
    item.sub === "watches"
      ? localWatchSrc(first?.id)
      : localClothingSrc(item.en, localHeroVariant?.en, localHeroVariant?.id, localHeroVariant?.ch);
  const hero =
    (vc ? itemThumb(vc, item.en, first?.ch ?? null) : null) ??
    localHero ??
    (vc ? variantImage(vc, item.en, first?.en, first?.ch) : null);
  return (
    <>
      {hero && <Visual src={hero} fallbackSrc={localHero} sec={item.sec} sub={item.sub} size="lg" />}
      <h2 className="detail-title">{item.zh}</h2>
      {showEn(item.zh, item.en) && <div className="en">{item.en}</div>}
      <div className="rows">
        {[...item.v]
          .sort((a, b) => Number(!!b.col?.includes(color)) - Number(!!a.col?.includes(color)))
          .map((v) => (
            <div key={v.id} className="row">
              <Visual
                src={
                  (vc ? variantImage(vc, item.en, v.en, v.ch) : null) ??
                  (item.sub === "watches"
                    ? localWatchSrc(v.id)
                    : localClothingSrc(item.en, v.en, v.id, v.ch))
                }
                sec={item.sec}
                sub={item.sub}
                col={v.col?.[0]}
                sw={v.sw}
                size="sm"
              />
              <div className="grow">
                <div className="primary">
                  {v.sw && <i className="sw-dot inline" style={{ background: v.sw }} />}
                  {v.zh || item.zh}
                </div>
                {v.en && <div className="en">{v.en}</div>}
                <div>
                  <Price values={[v.p]} /> <Badge ch={v.ch} />
                </div>
              </div>
              <OwnedToggle checked={ownedSet.has(v.id)} onChange={() => toggleOwned(v.id)} />
            </div>
          ))}
      </div>
    </>
  );
}

function BarberTab({ items }: { items: BarberItem[] }) {
  const ownedSet = useOwned();
  const [query, setQuery] = useNavState("query", "");
  const [ch, setCh] = useNavState<ChFilter>("ch", "all");
  const [unowned, setUnowned] = useNavState("unowned", false);
  const [cat, setCat] = useNavState("cat", "hairstyle");
  const [sub, setSub] = useNavState("sub", "all");
  const { item, clearItem } = useItemParam();
  const [highlight, setHighlight] = useState<string | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);
  const locatedRef = useRef<string | null>(null);

  const inCat = useMemo(() => items.filter((it) => cat === "all" || it.cat === cat), [items, cat]);
  const showSubs = cat === "hairstyle" || cat === "makeup";
  const subOptions = useMemo(() => {
    const present = new Set(inCat.map((it) => it.sub));
    return taxonomy.barber.subs.filter((s) => present.has(s.id));
  }, [inCat]);
  const list = useMemo(() => {
    const out = inCat.filter(
      (it) =>
        (!showSubs || sub === "all" || it.sub === sub) &&
        matchesQuery(query, it.zh, it.en) &&
        chPasses(ch, [it.ch]) &&
        (!unowned || !ownedSet.has(it.id)),
    );
    if (cat !== "all") return out;
    const order = taxonomy.barber.categories.map((c) => c.id);
    return out.map((it, i) => ({ it, i })).sort((a, b) => order.indexOf(a.it.cat) - order.indexOf(b.it.cat) || a.i - b.i).map((x) => x.it);
  }, [inCat, cat, showSubs, sub, query, ch, unowned, ownedSet]);
  const catZh = new Map(taxonomy.barber.categories.map((c) => [c.id, c.zh]));
  const [limit, more] = useLimit(JSON.stringify([query, ch, unowned, cat, sub]));

  // Barber has no detail UI: an ?item= deep link only locates and highlights the row.
  const target = useMemo(() => (item ? (items.find((it) => it.id === item) ?? null) : null), [item, items]);
  const targetVisible = !!target && list.some((it) => it.id === target.id);
  useEffect(() => {
    if (!item) {
      locatedRef.current = null;
      setHighlight((current) => (current === null ? current : null));
      return;
    }
    if (!target) {
      clearItem();
      return;
    }
    if (locatedRef.current === item) return;
    if (!targetVisible) {
      if (query !== target.zh) setQuery(target.zh);
      if (unowned) setUnowned(false);
      if (cat !== "all") setCat("all");
      if (sub !== "all") setSub("all");
      if (ch !== "all") setCh("all");
      return;
    }
    locatedRef.current = item;
    setHighlight((current) => (current === item ? current : item));
    const frame = requestAnimationFrame(() => {
      if (typeof targetRef.current?.scrollIntoView === "function") targetRef.current.scrollIntoView({ block: "center" });
    });
    const timer = window.setTimeout(() => setHighlight((current) => (current === item ? null : current)), 2000);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [item, target, targetVisible, query, unowned, cat, sub, ch, setQuery, setUnowned, setCat, setSub, setCh, clearItem]);
  const targetIndex = target ? list.findIndex((it) => it.id === target.id) : -1;
  const visibleLimit = targetIndex >= limit ? targetIndex + 1 : limit;

  const groups: FilterGroup[] = [
    {
      id: "cat",
      label: "分类",
      value: cat,
      onChange: (id) => {
        setCat(id);
        setSub("all");
      },
      options: [ALL, ...taxonomy.barber.categories.map((c) => ({ id: c.id, label: c.zh }))],
    },
  ];
  if (showSubs) {
    groups.push({ id: "sub", label: "风格", value: sub, onChange: setSub, options: [ALL, ...subOptions.map((s) => ({ id: s.id, label: s.zh }))] });
  }
  groups.push({
    id: "ch",
    label: "角色",
    value: ch,
    onChange: (id) => setCh(id as ChFilter),
    options: [
      { ...ALL, count: inCat.length },
      { id: "J", label: "Jason", count: inCat.filter((it) => chPasses("J", [it.ch])).length },
      { id: "L", label: "Lucia", count: inCat.filter((it) => chPasses("L", [it.ch])).length },
    ],
  });

  return (
    <TabLayout
      filters={{
        search: query,
        onSearch: setQuery,
        groups,
        toggles: [{ id: "unowned", label: "只看未拥有", checked: unowned, onChange: setUnowned }],
        resultCount: list.length,
      }}
    >
      <Paged items={list} limit={visibleLimit} onMore={more} className="rows">
        {(it) => (
          <Fragment key={it.id}>
            {cat === "all" && list.find((x) => x.cat === it.cat) === it && <SignLabel>{catZh.get(it.cat)}</SignLabel>}
            <div
              className={`row${highlight === it.id ? " deep-link-target" : ""}`}
              data-item-id={it.id}
              ref={it.id === item ? targetRef : undefined}
            >
              <LocalThumb
                src={localBarberSrc(it)}
                fallback={it.sw ? <i className="sw-chip" style={{ background: chipBackground(it.sw) }} /> : undefined}
              />
              <div className="grow">
                <div className="primary">{it.zh}</div>
                {showEn(it.zh, it.en) && <div className="en">{it.en}</div>}
                <div>
                  <Price values={[it.p]} /> <Badge ch={it.ch} />
                </div>
              </div>
              <OwnedToggle checked={ownedSet.has(it.id)} onChange={() => toggleOwned(it.id)} />
              <MapTargetLink target={BARBER_TARGET} label="查看美容美发店" iconOnly />
            </div>
          </Fragment>
        )}
      </Paged>
      <VcCredit vc={false} leonida viData barber />
    </TabLayout>
  );
}

function TattooTab({ items }: { items: TattooItem[] }) {
  const ownedSet = useOwned();
  const [query, setQuery] = useNavState("query", "");
  const [unowned, setUnowned] = useNavState("unowned", false);
  const [part, setPart] = useNavState("part", "all");
  const { item, clearItem } = useItemParam();
  const [highlight, setHighlight] = useState<string | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);
  const locatedRef = useRef<string | null>(null);
  const types: Record<string, string> = taxonomy.tattoos.types;
  const list = useMemo(
    () =>
      items.filter(
        (it) =>
          (part === "all" || it.part === part) &&
          matchesQuery(query, it.zh, it.en) &&
          (!unowned || it.v.some((v) => !ownedSet.has(v.id))),
      ),
    [items, part, query, unowned, ownedSet],
  );
  const [limit, more] = useLimit(JSON.stringify([query, unowned, part]));

  // Tattoos have no detail UI: an ?item= deep link only locates and highlights the row.
  const target = useMemo(() => (item ? (items.find((it) => it.id === item) ?? null) : null), [item, items]);
  const targetVisible = !!target && list.some((it) => it.id === target.id);
  useEffect(() => {
    if (!item) {
      locatedRef.current = null;
      setHighlight((current) => (current === null ? current : null));
      return;
    }
    if (!target) {
      clearItem();
      return;
    }
    if (locatedRef.current === item) return;
    if (!targetVisible) {
      if (query !== target.zh) setQuery(target.zh);
      if (unowned) setUnowned(false);
      if (part !== "all") setPart("all");
      return;
    }
    locatedRef.current = item;
    setHighlight((current) => (current === item ? current : item));
    const frame = requestAnimationFrame(() => {
      if (typeof targetRef.current?.scrollIntoView === "function") targetRef.current.scrollIntoView({ block: "center" });
    });
    const timer = window.setTimeout(() => setHighlight((current) => (current === item ? null : current)), 2000);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [item, target, targetVisible, query, unowned, part, setQuery, setUnowned, setPart, clearItem]);
  const targetIndex = target ? list.findIndex((it) => it.id === target.id) : -1;
  const visibleLimit = targetIndex >= limit ? targetIndex + 1 : limit;

  return (
    <TabLayout
      filters={{
        search: query,
        onSearch: setQuery,
        groups: [
          { id: "part", label: "部位", value: part, onChange: setPart, options: [ALL, ...taxonomy.tattoos.parts.map((p) => ({ id: p.id, label: p.zh }))] },
        ],
        toggles: [{ id: "unowned", label: "只看未拥有", checked: unowned, onChange: setUnowned }],
        resultCount: list.length,
      }}
    >
      <Paged items={list} limit={visibleLimit} onMore={more} className="rows">
        {(it) => (
          <div
            key={it.id}
            className={`row tattoo-row${highlight === it.id ? " deep-link-target" : ""}`}
            data-item-id={it.id}
            ref={it.id === item ? targetRef : undefined}
          >
            <LocalThumb src={tattooThumbSrc(it)} />
            <div className="grow">
              <div className="primary">{it.zh}</div>
              {showEn(it.zh, it.en) && <div className="en">{it.en}</div>}
            </div>
            <div className="variant-toggles">
              {variantLabels(it.v.map((v) => v.type), types).map((label, i) => {
                const v = it.v[i];
                const on = ownedSet.has(v.id);
                return (
                  <button key={v.id} className={`vt${on ? " on" : ""}`} aria-pressed={on} onClick={() => toggleOwned(v.id)}>
                    <span className="vt-box" aria-hidden="true">
                      {on && <Icon name="check" size={12} />}
                    </span>
                    {label} <span className="num">${v.p.toLocaleString("en-US")}</span>
                  </button>
                );
              })}
            </div>
            <MapTargetLink target={TATTOO_TARGET} label="查看纹身店" iconOnly />
          </div>
        )}
      </Paged>
      <VcCredit vc={false} leonida viData tattoo />
    </TabLayout>
  );
}
