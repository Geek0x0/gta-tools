import { Fragment, useMemo } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { Chips, Code, MapRowLink, PageHeader, Paged, SignHeading, SignLabel, useLimit } from "../components/ui";
import type { PlacePoint, PlacesData } from "../data/types";
import { loadPlaces, useAsync } from "../lib/data";
import { DOORS_CATEGORY, ROBBERY_EXCLUDED, SAFES_CATEGORY } from "../lib/guide";
import { useNavState } from "../lib/navState";
import { showEn, usePlaceIndex } from "../lib/places";
import { parseSafe } from "../lib/safe";

function Shell({ title, sub, children }: { title: string; sub?: string; children: (places: PlacesData) => ReactNode }) {
  const { data, loading, error, retry } = useAsync(loadPlaces);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;
  return (
    <div className="page">
      <Link to="/guide" className="back">
        返回攻略
      </Link>
      <PageHeader title={title} sub={sub} />
      {children(data)}
    </div>
  );
}

const mapTo = (p: PlacePoint) => `/map?place=${encodeURIComponent(p.k)}`;

export function GuideRobberiesPage() {
  return <Shell title="抢劫点位">{(places) => <Robberies places={places} />}</Shell>;
}

function Robberies({ places }: { places: PlacesData }) {
  const index = usePlaceIndex(places);
  const group = places.groups.find((g) => g.id === "robberies");
  const cats = (group?.categories ?? []).filter((c) => !ROBBERY_EXCLUDED.includes(c.id));
  const [cat, setCat] = useNavState("cat", "all");
  const points = useMemo(
    () => cats.filter((c) => cat === "all" || c.id === cat).flatMap((c) => index.pointsByCat.get(c.id) ?? []),
    [cats, cat, index],
  );
  const [limit, more] = useLimit(cat);
  return (
    <>
      <Chips
        value={cat}
        onChange={setCat}
        options={[{ id: "all", label: "全部" }, ...cats.map((c) => ({ id: c.id, label: c.zh }))]}
      />
      <Paged items={points} limit={limit} onMore={more} className="rows cols-2">
        {(p) => (
          <MapRowLink key={p.k} to={mapTo(p)}>
            <div className="primary">{p.n}</div>
            {showEn(p.n, p.e) && <div className="en">{p.e}</div>}
            {p.a && <div className="muted">{p.a}</div>}
            {p.d && <div className="desc">{p.d}</div>}
          </MapRowLink>
        )}
      </Paged>
    </>
  );
}

export function GuideCodesPage() {
  return (
    <Shell title="保险箱与门禁" sub="密码来自游戏文件；保险箱是否出现取决于游戏内条件，地图位置仅供参考。">
      {(places) => <Codes places={places} />}
    </Shell>
  );
}

type SafeFilter = "all" | "code" | "game" | "none";

function SafeCodes({ d }: { d: string }) {
  const info = parseSafe(d);
  if (info.status === "code") return <Code>{info.codes[0]}</Code>;
  if (info.status === "candidates") {
    return (
      <div className="code-list">
        <span className="muted fine">{info.label}</span>
        {info.codes.map((c) => (
          <Code key={c}>{c}</Code>
        ))}
      </div>
    );
  }
  return <span className="status-tag">{info.label}</span>;
}

function Codes({ places }: { places: PlacesData }) {
  const index = usePlaceIndex(places);
  const doors = useMemo(
    () => [...(index.pointsByCat.get(DOORS_CATEGORY) ?? [])].sort((a, b) => (a.a ?? "").localeCompare(b.a ?? "", "zh")),
    [index],
  );
  const [filter, setFilter] = useNavState<SafeFilter>("filter", "all");
  const safes = useMemo(() => {
    const all = index.pointsByCat.get(SAFES_CATEGORY) ?? [];
    if (filter === "all") return all;
    return all.filter((p) => {
      const st = parseSafe(p.d ?? "").status;
      return filter === "code" ? st === "code" || st === "candidates" : st === filter;
    });
  }, [index, filter]);
  const [limit, more] = useLimit(filter);
  return (
    <>
      <SignHeading>密码门</SignHeading>
      <div className="rows cols-2">
        {doors.map((p, i) => (
          <Fragment key={p.k}>
            {(i === 0 || doors[i - 1].a !== p.a) && <SignLabel>{p.a ?? "未标注区域"}</SignLabel>}
            <MapRowLink to={mapTo(p)}>
              <div className="primary">{p.n}</div>
              {p.code && <Code>{p.code}</Code>}
              {p.d && <div className="desc">{p.d}</div>}
            </MapRowLink>
          </Fragment>
        ))}
      </div>
      <SignHeading>保险箱</SignHeading>
      <Chips
        value={filter}
        onChange={setFilter}
        options={[
          { id: "all", label: "全部" },
          { id: "code", label: "有密码" },
          { id: "game", label: "密码由游戏设定" },
          { id: "none", label: "未设置密码" },
        ]}
      />
      <Paged items={safes} limit={limit} onMore={more} className="rows cols-2">
        {(p) => (
          <MapRowLink key={p.k} to={mapTo(p)}>
            <div className="primary">{p.a ?? p.n}</div>
            <SafeCodes d={p.d ?? ""} />
          </MapRowLink>
        )}
      </Paged>
    </>
  );
}
