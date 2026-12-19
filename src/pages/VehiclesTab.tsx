import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { Icon } from "../components/icons";
import { MapTargetLink } from "../components/MapTargetLink";
import { MediaImage } from "../components/MediaImage";
import { Chips, CloseButton, SearchInput, Sheet, Toggle, useLimit, useMediaQuery } from "../components/ui";
import type { CollectionType, PlacesData, Vehicle } from "../data/types";
import { vehicleTarget } from "../lib/catalogMap";
import type { MapTarget } from "../lib/catalogMap";
import { loadVehicles, useAsync } from "../lib/data";
import { useItemParam } from "../lib/deepLink";
import { priceRange } from "../lib/format";
import { safeExternalUrl } from "../lib/links";
import { useNavState } from "../lib/navState";
import {
  cardTags,
  collectionCounts,
  detailTags,
  filterCatalog,
  groupVariants,
  matchesCollectionType,
  vehicleTitle,
} from "../lib/vehicleCatalog";

const FEATURED_IDS = [
  "street-lcc-avarus",
  "purple-drank-emerus",
  "piccia-dragon-gate-furia",
  "bourbon-windsor",
  "gold-rope-infernus",
  "devils-rope-gauntlet",
  "gunrunner-kamacho",
  "class-act-comet",
  "searing-zombie-bobber",
];

function featuredFacts(vehicle: Vehicle): [string, string][] {
  const facts: [string, string | undefined][] = [
    ["现实原型", vehicle.realModel && `${vehicle.realModel.name}${vehicle.realModel.zh ? ` · ${vehicle.realModel.zh}` : ""}`],
    ["位置", vehicle.loc_zh],
    ["获取条件", vehicle.unlock],
    ["寻找提示", vehicle.findTip?.title],
  ];
  return facts.filter((fact): fact is [string, string] => Boolean(fact[1])).slice(0, 3);
}

const ALL_TYPE = { id: "all", label: "全部" };

function vehicleImageSrc(vehicle: Vehicle): string {
  return vehicle.pic ? `/img/vehicles/${vehicle.pic}` : "";
}

function relatedVehicles(vehicle: Vehicle, families: Map<string, Vehicle[]>, all: Vehicle[]): Vehicle[] {
  const direct = families.get(vehicle.id);
  if (direct && direct.length > 0) return direct;
  for (const [baseId, variants] of families) {
    if (variants.some((v) => v.id === vehicle.id)) {
      const base = all.find((v) => v.id === baseId);
      return [...(base ? [base] : []), ...variants].filter((v) => v.id !== vehicle.id);
    }
  }
  return [];
}

function quoteRows(vehicle: Vehicle): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (vehicle.sell_range?.length) rows.push({ label: "出售价", value: priceRange(vehicle.sell_range) });
  if (vehicle.reg?.length) rows.push({ label: "登记价", value: priceRange(vehicle.reg) });
  if (vehicle.chan) rows.push({ label: "渠道", value: vehicle.chan });
  if (vehicle.tracker) rows.push({ label: "追踪器", value: vehicle.tracker });
  return rows;
}

const SOURCE_URL = "https://vice-atlas-c9b.pages.dev/cars/";

function VehicleDetail({
  vehicle,
  related,
  target,
  onClose,
  onOpen,
}: {
  vehicle: Vehicle;
  related: Vehicle[];
  target: MapTarget | null;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const title = vehicleTitle(vehicle);
  const stats: { label: string; value: number }[] = [];
  const addStat = (label: string, value: number | undefined) => {
    if (typeof value === "number") stats.push({ label, value });
  };
  addStat("极速", vehicle.speed);
  addStat("加速", vehicle.accel);
  addStat("沥青", vehicle.asphalt);
  addStat("越野", vehicle.offroad);
  addStat("强度", vehicle.strength);
  addStat("沥青操控", vehicle.asphaltHandling);
  addStat("越野操控", vehicle.offroadHandling);
  const quoteFields = quoteRows(vehicle);
  const tipUrl = safeExternalUrl(vehicle.findTip?.url);
  const mapUrl = safeExternalUrl(vehicle.findTip?.mapUrl);

  return (
    <>
      <CloseButton onClick={onClose} />
      <MediaImage className="media-img vehicle-detail-img" src={vehicleImageSrc(vehicle)} fallback="暂无图片" alt="" />
      <h2 className="detail-title">{title}</h2>
      {vehicle.en && vehicle.en !== title && <div className="en">{vehicle.en}</div>}
      <div className="tags">
        {detailTags(vehicle).map((tag) => (
          <span key={tag} className="badge">
            {tag}
          </span>
        ))}
      </div>
      {vehicle.variantFeature && <p className="desc">{vehicle.variantFeature}</p>}
      {stats.length > 0 && (
        <div className="vehicle-stats">
          {stats.map((stat) => (
            <div key={stat.label} className="vehicle-stat">
              <span className="muted fine">{stat.label}</span>
              <span className="num">{stat.value}</span>
            </div>
          ))}
        </div>
      )}
      {quoteFields.length > 0 && (
        <section className="vehicle-detail-section">
          <h3>报价</h3>
          <div className="vehicle-stats">
            {quoteFields.map((quote) => (
              <div key={quote.label} className="vehicle-stat">
                <span className="muted fine">{quote.label}</span>
                <span className="num">{quote.value}</span>
              </div>
            ))}
          </div>
        </section>
      )}
      {vehicle.realModel && (
        <section className="vehicle-detail-section">
          <h3>现实原型</h3>
          <p>
            {vehicle.realModel.name}
            {vehicle.realModel.zh ? ` · ${vehicle.realModel.zh}` : ""}
          </p>
        </section>
      )}
      {vehicle.loc_zh && (
        <section className="vehicle-detail-section">
          <h3>位置</h3>
          <p>{vehicle.loc_zh}</p>
        </section>
      )}
      {vehicle.unlock && (
        <section className="vehicle-detail-section">
          <h3>获取条件</h3>
          <p>{vehicle.unlock}</p>
        </section>
      )}
      {vehicle.findTip && (
        <section className="vehicle-detail-section">
          <h3>寻找提示</h3>
          {vehicle.findTip.title && <p>{vehicle.findTip.title}</p>}
          {vehicle.findTip.steps && vehicle.findTip.steps.length > 0 && (
            <ol className="vehicle-tip-steps">
              {vehicle.findTip.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          )}
          {tipUrl && (
            <p>
              <a href={tipUrl} target="_blank" rel="noopener noreferrer">
                查看提示来源
              </a>
            </p>
          )}
          {mapUrl && (
            <p>
              <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                查看地图
              </a>
            </p>
          )}
        </section>
      )}
      {vehicle.egg && (
        <section className="vehicle-detail-section">
          <h3>彩蛋</h3>
          <p>{vehicle.egg}</p>
        </section>
      )}
      {vehicle.rec && (
        <section className="vehicle-detail-section">
          <h3>推荐</h3>
          <p>{vehicle.rec}</p>
        </section>
      )}
      {vehicle.quotes && vehicle.quotes.length > 0 && (
        <section className="vehicle-detail-section">
          <h3>引述</h3>
          {vehicle.quotes.map((quote, index) => {
            const quoteUrl = safeExternalUrl(quote.u);
            return (
              <blockquote key={index}>
                <p>{quote.t}</p>
                {(quote.p || quoteUrl) && (
                  <footer className="vehicle-quote-source">
                    {quoteUrl ? (
                      <a href={quoteUrl} target="_blank" rel="noopener noreferrer">
                        {quote.p ?? "来源"}
                      </a>
                    ) : (
                      quote.p
                    )}
                  </footer>
                )}
              </blockquote>
            );
          })}
        </section>
      )}
      {vehicle.source && (
        <section className="vehicle-detail-section">
          <h3>来源</h3>
          <p className="muted fine">{vehicle.source}</p>
        </section>
      )}
      {related.length > 0 && (
        <section className="vehicle-detail-section">
          <h3>同款车型</h3>
          <div className="vehicle-related">
            {related.map((variant) => {
              const variantTitle = vehicleTitle(variant);
              return (
                <button key={variant.id} className="vehicle-related-item" onClick={() => onOpen(variant.id)}>
                  <strong>{variantTitle}</strong>
                  {variant.en && variant.en !== variantTitle && <span className="en">{variant.en}</span>}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <MapTargetLink target={target} />
    </>
  );
}

export function VehiclesTab({ places }: { places: PlacesData | null }) {
  const { data, loading, error, retry } = useAsync(loadVehicles);
  const [query, setQuery] = useNavState("query", "");
  const [type, setType] = useNavState("type", "all");
  const [collection, setCollection] = useNavState<CollectionType>("collection", "all");
  const [merged, setMerged] = useNavState("merged", false);
  const [openId, setOpenId] = useNavState<string | null>("open", null);
  const { item, setItem, clearItem } = useItemParam();
  const [expanded, setExpanded] = useState(false);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const mobile = useMediaQuery("(max-width: 760px)");
  const [limit, more] = useLimit(JSON.stringify([query, type, collection, merged]), 60);

  // The URL is the single source of truth: no item means no open detail, and an
  // item param always wins over the per-entry open nav state.
  useEffect(() => {
    if (!data) return;
    if (!item) {
      setOpenId((current) => (current === null ? current : null));
      return;
    }
    if (!data.vehicles.some((vehicle) => vehicle.id === item)) {
      clearItem();
      return;
    }
    setOpenId((current) => (current === item ? current : item));
  }, [item, data, clearItem, setOpenId]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;

  const matches = filterCatalog(data.vehicles, type, query);
  const counts = collectionCounts(matches);
  const list = matches.filter((vehicle) => matchesCollectionType(vehicle, collection));
  const { rows, families } = merged
    ? groupVariants(list, data.vehicles, query)
    : { rows: list, families: new Map<string, Vehicle[]>() };
  const open = openId ? (data.vehicles.find((vehicle) => vehicle.id === openId) ?? null) : null;
  const openTarget = open && places ? vehicleTarget(open, places) : null;
  const related = open ? relatedVehicles(open, families, data.vehicles) : [];

  const chooseType = (nextType: string) => {
    setType(nextType);
    setCollection("all");
    setExpanded(false);
  };
  const openItem = (id: string) => {
    setOpenId(id);
    setItem(id);
  };
  const closeItem = () => {
    setOpenId(null);
    clearItem();
  };
  const toggleOpen = (id: string) => (open?.id === id ? closeItem() : openItem(id));

  const showFeatured = query.trim() === "" && type === "all" && collection === "all" && !merged;
  const featuredCandidates = FEATURED_IDS.map((id) => data.vehicles.find((vehicle) => vehicle.id === id)).filter(
    (vehicle): vehicle is Vehicle => !!vehicle,
  );
  const featured =
    showFeatured && featuredCandidates.length > 0 ? featuredCandidates[featuredIndex % featuredCandidates.length] : null;
  const visibleRows = rows.slice(0, limit);
  const typeOptions = [ALL_TYPE, ...data.types.slice(0, 3).map((item) => ({ id: item, label: item }))];
  if (type !== ALL_TYPE.id && !typeOptions.some((option) => option.id === type)) {
    typeOptions.push({ id: type, label: type });
  }
  const sourceUrl = safeExternalUrl(SOURCE_URL);
  const collectionOptions = data.collectionTypes.map((item) => ({
    id: item.id,
    label: item.label,
    count: counts[item.id],
  }));

  return (
    <div className="vehicle-tab" data-detail={open ? "true" : undefined}>
      <div className="vehicle-main">
        <header className="vehicle-head">
          <div className="vehicle-head-main">
            <h2>车辆图鉴</h2>
            <span className="count vehicle-count">{merged ? `${rows.length} 款车型` : `${list.length} 辆`}</span>
          </div>
          <Toggle checked={merged} onChange={setMerged}>
            合并特别版
          </Toggle>
          <Link className="chip" to="/guide/vehicles">
            获取指南
          </Link>
        </header>

        <div className="vehicle-search-row">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="搜车名、现实原型、车型、地点或获取条件"
          />
          <button className="btn vehicle-filter-btn" onClick={() => setSheetOpen(true)}>
            <Icon name="filter" size={18} />
            车辆筛选
          </button>
        </div>

        {expanded ? (
          <div className="vehicle-type-groups">
            <Chips wrap value={type} onChange={chooseType} options={[ALL_TYPE]} />
            {data.typeGroups.map((group) => (
              <div key={group.label} className="vehicle-type-group">
                <div className="vehicle-group-label">{group.label}</div>
                <Chips
                  wrap
                  value={type}
                  onChange={chooseType}
                  options={group.types.map((item) => ({ id: item, label: item }))}
                />
              </div>
            ))}
            <button className="text-btn vehicle-type-toggle" onClick={() => setExpanded(false)}>
              收起分类
            </button>
          </div>
        ) : (
          <div className="chips-line vehicle-type-row">
            <Chips value={type} onChange={chooseType} options={typeOptions} />
            <button className="text-btn vehicle-type-toggle" onClick={() => setExpanded(true)}>
              展开分类
            </button>
          </div>
        )}

        <section className="vehicle-collections">
          <h3 className="vehicle-section-title">收录类型</h3>
          <Chips
            wrap
            value={collection}
            onChange={(id) => setCollection(id as CollectionType)}
            options={collectionOptions}
          />
        </section>

        {featured && (
          <section className="vehicle-featured">
            <button className="vehicle-featured-main" onClick={() => openItem(featured.id)}>
              <span className="media-wrap vehicle-featured-media">
                <MediaImage className="media-img" src={vehicleImageSrc(featured)} fallback="暂无图片" loading="lazy" alt="" />
              </span>
              <span className="vehicle-featured-body">
                <span className="vehicle-featured-eyebrow">精选载具</span>
                <strong className="card-name">{vehicleTitle(featured)}</strong>
                {featured.en && featured.en !== vehicleTitle(featured) && <span className="en">{featured.en}</span>}
                <span className="vehicle-featured-tags">
                  {cardTags(featured).map((tag) => (
                    <span key={tag} className="badge">
                      {tag}
                    </span>
                  ))}
                </span>
                {featuredFacts(featured).length > 0 && (
                  <span className="vehicle-featured-facts">
                    {featuredFacts(featured).map(([label, value]) => (
                      <span key={label} className="vehicle-featured-fact">
                        <span className="muted fine">{label}</span>
                        <span>{value}</span>
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </button>
            <button
              className="text-btn vehicle-featured-next"
              onClick={() => setFeaturedIndex((index) => (index + 1) % featuredCandidates.length)}
            >
              换一辆精选
            </button>
          </section>
        )}

        {rows.length === 0 ? (
          <div className="empty vehicle-empty">
            <p>没有匹配的车型</p>
            <p className="muted">试试其他车型、收录类型或关键词。</p>
          </div>
        ) : (
          <div className="vehicle-grid">
            {visibleRows.map((vehicle) => {
              const title = vehicleTitle(vehicle);
              const family = families.get(vehicle.id);
              return (
                <button
                  key={vehicle.id}
                  className={`card vehicle-card${open?.id === vehicle.id ? " selected" : ""}`}
                  onClick={() => toggleOpen(vehicle.id)}
                >
                  <span className="media-wrap vehicle-card-media">
                    <MediaImage
                      className="media-img"
                      src={vehicleImageSrc(vehicle)}
                      fallback="暂无图片"
                      loading="lazy"
                      alt=""
                    />
                  </span>
                  <span className="card-body">
                    <span className="vehicle-card-tags">
                      {cardTags(vehicle, type).map((tag) => (
                        <span key={tag} className="badge">
                          {tag}
                        </span>
                      ))}
                    </span>
                    <strong className="card-name">{title}</strong>
                    {vehicle.en && vehicle.en !== title && <span className="en clamp-1">{vehicle.en}</span>}
                    {family && family.length > 0 && (
                      <span className="vehicle-family-count">{family.length} 款特别版 ›</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {rows.length > limit && (
          <button className="btn wide" onClick={more}>
            加载更多
          </button>
        )}

        {sourceUrl && (
          <footer className="vehicle-source">
            <span className="muted fine">
              数据来源：
              <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
                罪城车库
              </a>
            </span>
          </footer>
        )}
      </div>

      {open && !mobile && (
        <aside className="vehicle-detail">
          <VehicleDetail
            vehicle={open}
            related={related}
            target={openTarget}
            onClose={closeItem}
            onOpen={openItem}
          />
        </aside>
      )}

      {open && mobile && (
        <Sheet label={vehicleTitle(open)} onClose={closeItem} backClose={false}>
          <VehicleDetail
            vehicle={open}
            related={related}
            target={openTarget}
            onClose={closeItem}
            onOpen={openItem}
          />
        </Sheet>
      )}

      {sheetOpen && (
        <Sheet label="车辆筛选" onClose={() => setSheetOpen(false)}>
          <CloseButton onClick={() => setSheetOpen(false)} />
          <div className="sheet-head">
            <strong>车辆筛选</strong>
          </div>
          <div className="filter-group">
            <div className="filter-label">车型</div>
            <Chips
              wrap
              value={type}
              onChange={(id) => {
                chooseType(id);
                setSheetOpen(false);
              }}
              options={[ALL_TYPE]}
            />
            {data.typeGroups.map((group) => (
              <div key={group.label} className="vehicle-filter-group">
                <div className="vehicle-group-label">{group.label}</div>
                <Chips
                  wrap
                  value={type}
                  onChange={(id) => {
                    chooseType(id);
                    setSheetOpen(false);
                  }}
                  options={group.types.map((item) => ({ id: item, label: item }))}
                />
              </div>
            ))}
          </div>
          <div className="filter-group">
            <div className="filter-label">收录类型</div>
            <Chips
              wrap
              value={collection}
              onChange={(id) => {
                setCollection(id as CollectionType);
                setSheetOpen(false);
              }}
              options={collectionOptions}
            />
          </div>
        </Sheet>
      )}
    </div>
  );
}
