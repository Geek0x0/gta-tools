import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import taxonomy from "../../scripts/spec/catalog-taxonomy.json";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { Icon } from "../components/icons";
import { MapTargetLink } from "../components/MapTargetLink";
import { MediaImage } from "../components/MediaImage";
import { VcCredit } from "../components/VcCredit";
import { WeaponAcqBlock } from "../components/WeaponAcqBlock";
import type { PlacesData } from "../data/types";
import { WEAPON_TARGET, animalTarget } from "../lib/catalogMap";
import { Chips, SignHeading, Paged, TabLayout, useLimit } from "../components/ui";
import { useItemParam } from "../lib/deepLink";
import { useNavState } from "../lib/navState";
import { brandMatchesType, groupBrands } from "../lib/stores";
import { showEn } from "../lib/places";
import { Link } from "react-router";
import { loadAnimals, loadStores, loadWeapons, useAsync } from "../lib/data";

function matches(q: string, ...names: string[]): boolean {
  const s = q.trim().toLowerCase();
  return !s || names.some((n) => n.toLowerCase().includes(s));
}

const ALL = { id: "all", label: "全部" };

function Ratings({ r, labels }: { r: number[] | null; labels: string[] }) {
  if (!r) return <p className="muted">游戏内未提供评级</p>;
  return (
    <div className="ratings">
      {labels.map((label, i) => (
        <div key={label} className="rating">
          <span className="muted">{label}</span>
          <span className="rating-bar">
            <i style={{ width: `${Math.min(100, r[i] * 10)}%` }} />
          </span>
          <span className="num">{r[i].toFixed(1)}</span>
        </div>
      ))}
    </div>
  );
}

interface MediaItem {
  id: string;
  zh: string;
  en: string;
  tag?: string;
}

function MediaCard({
  item,
  imgDir,
  selected,
  onSelect,
  zoomed,
}: {
  item: MediaItem;
  imgDir: string;
  selected: boolean;
  onSelect: () => void;
  zoomed?: boolean;
}) {
  return (
    <button className={`card${selected ? " selected" : ""}`} onClick={onSelect}>
      <span className={`media-wrap${zoomed ? " zoomed" : ""}`}>
        <MediaImage className="media-img" src={`/img/${imgDir}/${item.id}.webp`} loading="lazy" alt="" />
      </span>
      <span className="card-body">
        <strong className="card-name">{item.zh}</strong>
        {showEn(item.zh, item.en) && <span className="en clamp-1">{item.en}</span>}
        {item.tag && <span className="muted fine">{item.tag}</span>}
      </span>
    </button>
  );
}

function MediaDetail({
  imgDir,
  item,
  desc,
  zoomed,
  hero,
  children,
}: {
  imgDir: string;
  item: MediaItem;
  desc: string;
  zoomed?: boolean;
  hero?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      {hero ?? (
        <span className={`media-wrap lg${zoomed ? " zoomed" : ""}`}>
          <MediaImage className="media-img" src={`/img/${imgDir}/${item.id}.webp`} alt="" />
        </span>
      )}
      <h2 className="detail-title">{item.zh}</h2>
      {showEn(item.zh, item.en) && <div className="en">{item.en}</div>}
      {item.tag && <div className="muted fine">{item.tag}</div>}
      <p className="desc">{desc}</p>
      {children}
    </>
  );
}

export function WeaponsTab() {
  const { data, loading, error, retry } = useAsync(loadWeapons);
  const [query, setQuery] = useNavState("query", "");
  const [group, setGroup] = useNavState("group", "all");
  const [openId, setOpenId] = useNavState<string | null>("open", null);
  const { item, setItem, clearItem } = useItemParam();
  const open = (data?.weapons ?? []).find((w) => w.id === openId) ?? null;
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
    if (!data) return;
    if (!item) {
      setOpenId((current) => (current === null ? current : null));
      return;
    }
    if (!data.weapons.some((w) => w.id === item)) {
      clearItem();
      return;
    }
    setOpenId((current) => (current === item ? current : item));
  }, [item, data, clearItem, setOpenId]);

  const list = useMemo(
    () => (data?.weapons ?? []).filter((w) => (group === "all" || w.g === group) && matches(query, w.zh, w.en)),
    [data, group, query],
  );
  const equipment = useMemo(() => (data?.equipment ?? []).filter((e) => matches(query, e.zh, e.en)), [data, query]);
  const [limit, more] = useLimit(JSON.stringify([query, group]));
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;

  return (
    <TabLayout
      inline={{
        search: query,
        onSearch: setQuery,
        chips: (
          <Chips
            value={group}
            onChange={setGroup}
            options={[ALL, ...taxonomy.weapons.groups.map((g) => ({ id: g.id, label: g.zh })), { id: "equipment", label: "装备" }]}
          />
        ),
      }}
      detail={{
        label: "武器详情",
        onClose: closeItem,
        content: open && (
          <MediaDetail imgDir="weapons" item={open} desc={open.desc} zoomed>
            <Ratings r={open.r} labels={taxonomy.weapons.ratings} />
            <WeaponAcqBlock acq={open.acq} />
          </MediaDetail>
        ),
        actions: <MapTargetLink target={WEAPON_TARGET} label="查看武器商店" />,
      }}
    >
      {group !== "equipment" && (
        <Link to="/guide/weapons" className="row row-link">
          <div className="grow">
            <div className="primary">武器获取攻略</div>
            <div className="muted">192 把武器 · 价格、解锁与位置</div>
          </div>
          <Icon name="chevron" size={20} className="chev" />
        </Link>
      )}
      {group === "equipment" ? (
        <div className="rows">
          <SignHeading>装备</SignHeading>
          {equipment.map((e) => (
            <div key={e.id} className="row">
              <div className="grow">
                <div className="primary">{e.zh}</div>
                {e.zh !== e.en && <div className="en">{e.en}</div>}
                <div className="muted">{e.desc}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Paged items={list} limit={limit} onMore={more} className="grid media">
          {(w) => (
            <MediaCard
              key={w.id}
              item={w}
              imgDir="weapons"
              selected={open?.id === w.id}
              onSelect={() => (open?.id === w.id ? closeItem() : openItem(w.id))}
              zoomed
            />
          )}
        </Paged>
      )}
      <VcCredit leonida />
    </TabLayout>
  );
}

export function AnimalsTab({ places }: { places: PlacesData | null }) {
  const { data, loading, error, retry } = useAsync(loadAnimals);
  const [query, setQuery] = useNavState("query", "");
  const [group, setGroup] = useNavState("group", "all");
  const [openId, setOpenId] = useNavState<string | null>("open", null);
  const { item, setItem, clearItem } = useItemParam();
  const open = (data?.animals ?? []).find((a) => a.id === openId) ?? null;
  const openTarget = open && places ? animalTarget(open, places) : null;
  const mapLabel = openTarget?.kind === "category" ? "查看钓鱼点" : undefined;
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
    if (!data) return;
    if (!item) {
      setOpenId((current) => (current === null ? current : null));
      return;
    }
    if (!data.animals.some((a) => a.id === item)) {
      clearItem();
      return;
    }
    setOpenId((current) => (current === item ? current : item));
  }, [item, data, clearItem, setOpenId]);

  const list = useMemo(
    () => (data?.animals ?? []).filter((a) => (group === "all" || a.g === group) && matches(query, a.zh, a.en)),
    [data, group, query],
  );
  const [limit, more] = useLimit(JSON.stringify([query, group]));
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;

  return (
    <TabLayout
      inline={{
        search: query,
        onSearch: setQuery,
        chips: (
          <Chips value={group} onChange={setGroup} options={[ALL, ...taxonomy.animals.groups.map((g) => ({ id: g.id, label: g.zh }))]} />
        ),
      }}
      detail={{
        label: "动物详情",
        onClose: closeItem,
        content: open && (
          <MediaDetail imgDir="animals" item={open} desc={open.desc}>
            {open.cls && <p className="muted">分类：{open.cls}</p>}
            {open.weapon && <p className="muted">推荐武器：{open.weapon}</p>}
            {open.hab && <p className="muted">栖息地：{open.hab.join("、")}</p>}
            {open.size && <p className="muted">体型：{open.size}</p>}
          </MediaDetail>
        ),
        actions: openTarget ? <MapTargetLink target={openTarget} label={mapLabel} /> : null,
      }}
    >
      <Paged items={list} limit={limit} onMore={more} className="grid media">
        {(a) => (
          <MediaCard
            key={a.id}
            item={a}
            imgDir="animals"
            selected={open?.id === a.id}
            onSelect={() => (open?.id === a.id ? closeItem() : openItem(a.id))}
          />
        )}
      </Paged>
      <VcCredit leonida />
    </TabLayout>
  );
}

export function StoresTab() {
  const { data, loading, error, retry } = useAsync(loadStores);
  const [type, setType] = useNavState("type", "all");
  const [query, setQuery] = useNavState("query", "");
  const [openBrands, setOpenBrands] = useNavState<string[]>("open", []);
  const brands = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groupBrands(data?.stores ?? []).filter(
      (b) =>
        brandMatchesType(b, type) &&
        (!q || [b.name, ...b.stores.flatMap((s) => [s.zh, s.en, s.a ?? ""])].some((t) => t.toLowerCase().includes(q))),
    );
  }, [data, type, query]);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;

  const toggle = (name: string) => setOpenBrands((o) => (o.includes(name) ? o.filter((n) => n !== name) : [...o, name]));
  return (
    <TabLayout
      inline={{
        search: query,
        onSearch: setQuery,
        chips: <Chips value={type} onChange={setType} options={[ALL, ...taxonomy.stores.types.map((t) => ({ id: t.id, label: t.zh }))]} />,
      }}
    >
      <p className="muted">货架类别来自游戏文件；具体单品在哪家店出售，现有数据无法确定。</p>
      <p className="count">
        共 <span className="num">{brands.length}</span> 个品牌
      </p>
      <div className="rows brands">
        {brands.map((b) => {
          const isOpen = openBrands.includes(b.name);
          return (
            <div key={b.name} className="brand">
              <button className="row brand-head" aria-expanded={isOpen} onClick={() => toggle(b.name)}>
                <div className="grow">
                  <div className="primary">{b.name}</div>
                  <div className="muted fine">
                    <span className="num">{b.stores.length}</span> 家分店 · <span className="num">{b.cats.length}</span> 类货架
                  </div>
                </div>
                <Icon name="chevron" size={20} className={`chev${isOpen ? " open" : ""}`} />
              </button>
              {isOpen && (
                <div className="brand-body">
                  <div className="tags">
                    {b.cats.map((c) => (
                      <span key={c} className="badge">
                        {c}
                      </span>
                    ))}
                  </div>
                  <div className="rows">
                    {b.stores.map((s) =>
                      s.place ? (
                        <Link key={s.id} className="row row-link" to={`/map?place=${encodeURIComponent(s.place)}`}>
                          <div className="grow">{s.a ?? s.en}</div>
                          <Icon name="pin" size={20} className="row-pin" />
                        </Link>
                      ) : (
                        <div key={s.id} className="row">
                          <div className="grow">{s.a ?? s.en}</div>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <VcCredit leonida />
    </TabLayout>
  );
}
