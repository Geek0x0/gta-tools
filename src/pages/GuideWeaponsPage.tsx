import { useMemo } from "react";
import { Link } from "react-router";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { Chips, PageHeader, SearchInput, SignHeading } from "../components/ui";
import type { Weapon, WeaponAcquisitionKind } from "../data/types";
import { loadWeapons, useAsync } from "../lib/data";
import { useNavState } from "../lib/navState";
import { showEn } from "../lib/places";
import { ACQ_KIND_LABELS, formatWeaponPrice } from "../lib/weaponAcq";

const KIND_ORDER: WeaponAcquisitionKind[] = ["buy", "found", "taken", "base", "gift", "mission"];

type KindFilter = "all" | WeaponAcquisitionKind | "other";

const KIND_FILTERS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "buy", label: "购买" },
  { id: "found", label: "拾取" },
  { id: "taken", label: "夺取" },
  { id: "base", label: "基础" },
  { id: "other", label: "其他" },
];

function matchesKind(filter: KindFilter, kind: WeaponAcquisitionKind): boolean {
  if (filter === "all") return true;
  if (filter === "other") return kind === "gift" || kind === "mission";
  return kind === filter;
}

function matchesQuery(query: string, weapon: Weapon): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return weapon.zh.toLowerCase().includes(q) || weapon.en.toLowerCase().includes(q);
}

function WeaponRow({ weapon }: { weapon: Weapon }) {
  const acq = weapon.acq;
  if (!acq) return null;
  return (
    <Link to={`/catalog/weapons?item=${weapon.id}`} className="row guide-weapon-row" data-testid="guide-weapon-row">
      <div className="grow">
        <div className="primary">
          {weapon.zh}
          {showEn(weapon.zh, weapon.en) && <span className="en"> {weapon.en}</span>}
        </div>
        <div className="muted clamp-1">{acq.whereZh}</div>
      </div>
      <div className="guide-weapon-meta">
        <span className="badge">{ACQ_KIND_LABELS[acq.kind]}</span>
        {acq.missable === true && <span className="badge warn">可错过</span>}
        {acq.confidence === "single" && <span className="badge">单一来源</span>}
      </div>
      <span className={`num guide-weapon-price${acq.price === null ? " muted" : ""}`}>
        {formatWeaponPrice(acq.price)}
      </span>
    </Link>
  );
}

export function GuideWeaponsPage() {
  const { data, loading, error, retry } = useAsync(loadWeapons);
  const [query, setQuery] = useNavState("q", "");
  const [kind, setKind] = useNavState<KindFilter>("kind", "all");

  const visible = useMemo(
    () =>
      (data?.weapons ?? []).filter(
        (weapon) => weapon.acq !== undefined && matchesKind(kind, weapon.acq.kind) && matchesQuery(query, weapon),
      ),
    [data, kind, query],
  );

  const groups = KIND_ORDER.map((id) => ({
    id,
    weapons: visible.filter((weapon) => weapon.acq?.kind === id),
  }));

  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;

  return (
    <div className="page">
      <Link to="/guide" className="back">
        返回攻略
      </Link>
      <PageHeader title="武器获取攻略" sub="192 把武器 · 价格、解锁与位置" />
      <div className="filter-bar inline">
        <SearchInput value={query} onChange={setQuery} placeholder="搜索武器名称" />
        <Chips value={kind} onChange={setKind} options={KIND_FILTERS} />
      </div>
      <p className="count">
        共 <span className="num">{visible.length}</span> 把
      </p>
      {visible.length === 0 ? (
        <p className="empty">没有匹配的武器</p>
      ) : (
        groups.map((group) =>
          group.weapons.length === 0 ? null : (
            <section key={group.id}>
              <SignHeading>
                {ACQ_KIND_LABELS[group.id]} <span className="num">{group.weapons.length}</span>
              </SignHeading>
              <div className="rows">
                {group.weapons.map((weapon) => (
                  <WeaponRow key={weapon.id} weapon={weapon} />
                ))}
              </div>
            </section>
          ),
        )
      )}
    </div>
  );
}