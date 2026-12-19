import { Fragment, useMemo } from "react";
import { Link, useParams } from "react-router";
import { EmptyState, ErrorState, LoadingState } from "../components/AsyncState";
import { Icon } from "../components/icons";
import { TreasureProgress } from "../components/TreasureProgress";
import { Chips, Code, HubHero, HubList, HubRow, PageHeader, Progress, SignHeading, SignLabel, Toggle } from "../components/ui";
import type { PlacePoint, PlacesData } from "../data/types";
import { cardSetProgress, CARD_SETS_GROUP_ID } from "../lib/cardSets";
import { loadPlaces, useAsync } from "../lib/data";
import { useNavState } from "../lib/navState";
import { foundByCategory, showEn, usePlaceIndex } from "../lib/places";
import { toggleFound, useProgress } from "../lib/store";
import { treasureProgress } from "../lib/treasure";

export function CollectPage() {
  const { data: places, loading, error, retry } = useAsync(loadPlaces);
  const { categoryId } = useParams();
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!places) return <LoadingState />;
  return categoryId ? <CategoryList places={places} categoryId={categoryId} /> : <Overview places={places} />;
}

function Overview({ places }: { places: PlacesData }) {
  const { found } = useProgress();
  const index = usePlaceIndex(places);
  const counts = useMemo(() => foundByCategory(found, index), [found, index]);
  const treasure = useMemo(() => treasureProgress(places, index, found), [places, index, found]);
  const cardSets = useMemo(
    () => cardSetProgress(places, index, found),
    [places, index, found],
  );
  const cardSetsById = useMemo(
    () => new Map(cardSets.sets.map((set) => [set.id, set])),
    [cardSets],
  );
  const groups = places.groups
    .map((g) => ({ g, cats: g.categories.filter((c) => index.trackableByCat.has(c.id)) }))
    .filter((x) => x.cats.length > 0);
  let total = 0;
  let done = 0;
  for (const { cats } of groups) {
    for (const c of cats) {
      total += index.trackableByCat.get(c.id)!.length;
      done += counts.get(c.id) ?? 0;
    }
  }

  return (
    <div className="page hub">
      <PageHeader title="收集" />
      <HubHero
        value={
          <>
            {done}
            <span className="hero-total">/{total}</span>
          </>
        }
        caption="已找到"
        progress={{ value: done, total }}
      />
      <Link to="/platinum" className="row row-link">
        <div className="grow">
          白金 100% 清单<div className="muted">自动统计 + 手动补录</div>
        </div>
        <span className="num">›</span>
      </Link>
      {treasure.total > 0 && (
        <section>
          <SignHeading>寻宝进度</SignHeading>
          <TreasureProgress done={treasure.done} total={treasure.total} />
          <Progress value={treasure.done} total={treasure.total} />
        </section>
      )}
      {groups.map(({ g, cats }) => (
        <section key={g.id}>
          <SignHeading>{g.zh}</SignHeading>
          {g.id === CARD_SETS_GROUP_ID && cardSets.total > 0 && (
            <div className="card-set-summary" data-testid="card-set-summary">
              <span>{`已集齐 ${cardSets.completed}/${cardSets.total} 套`}</span>
              <Progress value={cardSets.completed} total={cardSets.total} />
            </div>
          )}
          <HubList>
            {cats.map((c, i) => {
              const n = counts.get(c.id) ?? 0;
              const t = index.trackableByCat.get(c.id)!.length;
              return (
                <HubRow
                  key={c.id}
                  to={`/collect/${c.id}`}
                  index={i}
                  title={c.zh}
                  sub={cardSetsById.get(c.id)?.complete ? "已集齐" : undefined}
                  value={`${n}/${t}`}
                  progress={{ value: n, total: t }}
                />
              );
            })}
          </HubList>
        </section>
      ))}
    </div>
  );
}

type Filter = "all" | "todo" | "done";

function CategoryList({ places, categoryId }: { places: PlacesData; categoryId: string }) {
  const { found } = useProgress();
  const index = usePlaceIndex(places);
  const [filter, setFilter] = useNavState<Filter>("filter", "all");
  const meta = index.catMeta.get(categoryId);
  const foundSet = useMemo(() => new Set(found), [found]);
  const points = useMemo(
    () =>
      [...(index.trackableByCat.get(categoryId) ?? [])].sort(
        (a, b) => Number(!a.a) - Number(!b.a) || (a.a ?? "").localeCompare(b.a ?? "", "zh") || a.n.localeCompare(b.n, "zh"),
      ),
    [index, categoryId],
  );
  if (!meta) return <p className="empty">分类不存在</p>;
  const done = points.filter((p) => foundSet.has(p.k)).length;
  const shown = points.filter((p) => filter === "all" || (filter === "done") === foundSet.has(p.k));

  return (
    <div className="page">
      <Link to="/collect" className="back">
        返回收集
      </Link>
      <PageHeader title={meta.zh} sub={`已找到 ${done}/${points.length}`} />
      <Progress value={done} total={points.length} />
      <div className="chips-line">
        <Chips<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { id: "all", label: "全部" },
            { id: "todo", label: "未找到" },
            { id: "done", label: "已找到" },
          ]}
        />
        <Link className="btn route-btn" to={`/map?route=${encodeURIComponent(categoryId)}`}>
          <Icon name="map" size={18} />
          路书
        </Link>
      </div>
      <div className="rows cols-2">
        {shown.map((p, i) => (
          <Fragment key={p.k}>
            {(i === 0 || shown[i - 1].a !== p.a) && <SignLabel>{p.a ?? "未标注区域"}</SignLabel>}
            <PointRow p={p} index={i + 1} found={foundSet.has(p.k)} />
          </Fragment>
        ))}
        {shown.length === 0 && (
          <EmptyState
            action={filter !== "all" ? { label: "清除筛选", onClick: () => setFilter("all") } : undefined}
          >
            没有条目
          </EmptyState>
        )}
      </div>
    </div>
  );
}

function PointRow({ p, index, found }: { p: PlacePoint; index: number; found: boolean }) {
  const to = `/map?place=${encodeURIComponent(p.k)}`;
  return (
    <div className="row">
      <span className="row-index num">{String(index).padStart(3, "0")}</span>
      <Toggle checked={found} onChange={() => toggleFound(p.k)} label="已找到" />
      <Link to={to} className="grow row-main">
        <div className="primary">{p.n}</div>
        {showEn(p.n, p.e) && <div className="en">{p.e}</div>}
        {p.a && <div className="muted">{p.a}</div>}
        {p.d && <div className="desc">{p.d}</div>}
        {p.h && (
          <div className="desc">
            <span className="muted">提示：</span>
            {p.h}
          </div>
        )}
        {p.code && <Code>{p.code}</Code>}
        {p.cl?.map((c) => (
          <div key={c} className="desc">
            <span className="muted">挑战：</span>
            {c}
          </div>
        ))}
      </Link>
      {p.p && (
        <a className="text-link" href={p.p} target="_blank" rel="noreferrer">
          截图
        </a>
      )}
      <Link to={to} className="row-pin" aria-label="地图">
        <Icon name="pin" size={20} />
      </Link>
    </div>
  );
}
