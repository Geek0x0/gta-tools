import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { PMTiles, leafletRasterLayer } from "pmtiles";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import type { PlacePoint, PlacesData } from "../data/types";
import { ORIGIN_X, ORIGIN_Y, WORLD_SIZE_PER_PIXEL, landExtent, markerRadius, pmTileAddress } from "../lib/geo";
import { HD_ARCHIVES, effectiveBase, hdKindForBase, probeHdArchive } from "../lib/hdTiles";
import type { HdKind } from "../lib/hdTiles";
import { loadPlaces, loadRegions, useAsync } from "../lib/data";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { Icon } from "../components/icons";
import { PointCard } from "../components/PointCard";
import { CloseButton, ScrollRow, Sheet, Toggle, useMediaQuery } from "../components/ui";
import { useBackClose } from "../lib/useBackClose";
import { TreasureProgress } from "../components/TreasureProgress";
import { clearTarget, isClear } from "../lib/cardInset";
import { clusterPoints } from "../lib/cluster";
import { defaultCats, foundByCategory, showEn, usePlaceIndex } from "../lib/places";
import type { PlaceIndex } from "../lib/places";
import { buildRoute, nextRouteStop, routeLength } from "../lib/route";
import { resolveMapCollection } from "../lib/mapCollection";
import { mapSearchCandidates, searchPlaces } from "../lib/placeSearch";
import { treasureProgress } from "../lib/treasure";
import { quickLayerIds, shouldCluster, visiblePoints } from "../lib/mapView";
import { setBase, setCats, setLabels, toggleFound, useProgress } from "../lib/store";
import type { BaseMap } from "../lib/store";

const PM_BOUNDS = L.latLngBounds([-11264, -15872], [13312, 8704]);
const AERIAL_BOUNDS = L.latLngBounds([-11264, -15872], [13312, 7168]);
const CRS = L.extend({}, L.CRS.Simple, {
  transformation: new L.Transformation(
    1 / WORLD_SIZE_PER_PIXEL,
    ORIGIN_X / WORLD_SIZE_PER_PIXEL,
    -1 / WORLD_SIZE_PER_PIXEL,
    ORIGIN_Y / WORLD_SIZE_PER_PIXEL,
  ),
});
const BACKGROUNDS: Record<BaseMap, string> = { map: "#549cb4", night: "#272962", aerial: "#0c222f" };
const BASE_LABELS: [BaseMap, string][] = [
  ["map", "地图"],
  ["night", "夜间"],
  ["aerial", "卫星"],
];

class HdArchive {
  private archive: PMTiles;

  constructor(url: string) {
    this.archive = new PMTiles(url);
  }

  getHeader(): ReturnType<PMTiles["getHeader"]> {
    return this.archive.getHeader();
  }

  getZxy(z: number, x: number, y: number, signal?: AbortSignal): ReturnType<PMTiles["getZxy"]> {
    const a = pmTileAddress(z, x, y);
    return this.archive.getZxy(a.z, a.x, a.y, signal);
  }
}

const hdArchives: Partial<Record<HdKind, HdArchive>> = {};

function getHdArchive(kind: HdKind): HdArchive {
  return (hdArchives[kind] ??= new HdArchive(HD_ARCHIVES[kind]));
}

function hdLayer(kind: HdKind, options: L.TileLayerOptions): L.GridLayer {
  return leafletRasterLayer(getHdArchive(kind) as unknown as PMTiles, options) as L.GridLayer;
}

const QUICK_LAYERS: { label: string; group?: string; cats?: string[] }[] = [
  { label: "收藏", group: "exploration" },
  { label: "收藏卡", group: "collectible_cards" },
  { label: "外观杂志", cats: ["native_style_magazines", "native_tattoo_magazines"] },
  { label: "帮派据点", group: "illegal_operations" },
  { label: "抢劫", group: "robberies" },
  { label: "特技", group: "stunts" },
  { label: "保险箱与密码门", cats: ["native_keypad_safes", "keypad_doors"] },
];
const ROUTE_LABEL_ZOOM = 4;
const LINKS = {
  tiles: "https://leonidapedia.wiki/",
  points: "https://jeanropke.github.io/GTAVIMap/",
  landmarks: "https://map.gtadb.org",
};

function Attribution({ wide, hd }: { wide: boolean; hd: boolean }) {
  const link = (href: string, text: string) => (
    <a href={href} target="_blank" rel="noreferrer">
      {text}
    </a>
  );
  return (
    <div className="fc attribution">
      {wide ? (
        <>
          {hd ? (
            <>底图: {link(LINKS.points, "GTAVIMap")}（Map imagery: Rockstar Games）</>
          ) : (
            <>底图: {link(LINKS.tiles, "LeonidaPedia")}</>
          )}{" "}
          | 点位: {link(LINKS.points, "GTAVIMap by jeanropke")},{" "}
          {link(LINKS.landmarks, "GTA VI Landmarks Data")} (CC BY 4.0)
        </>
      ) : (
        <>
          {!hd && <>{link(LINKS.tiles, "LeonidaPedia")} · </>}
          {link(LINKS.points, "GTAVIMap")} · {link(LINKS.landmarks, "GTA VI Landmarks")} (CC BY 4.0)
        </>
      )}
    </div>
  );
}

export function MapPage() {
  const { data: places, loading, error, retry } = useAsync(loadPlaces);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!places) return <LoadingState />;
  return <MapView places={places} />;
}

function clusterSize(n: number): number {
  return n < 10 ? 22 : n < 50 ? 28 : 34;
}

function MapView({ places }: { places: PlacesData }) {
  const progress = useProgress();
  const [params] = useSearchParams();
  const place = params.get("place");
  const routeParam = params.get("route");
  const pointsParam = params.get("points");
  const catParam = params.get("cat");
  const navigate = useNavigate();
  const wide = useMediaQuery("(min-width: 900px)");
  const { data: regions, error: regionsError, retry: regionsRetry } = useAsync(loadRegions);
  const index = usePlaceIndex(places);
  const { pointByKey, pointsByCat, catMeta } = index;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const extent = useMemo(() => L.latLngBounds(landExtent(places.points.filter((p) => p.s === "gtavimap"))), [places]);
  const extentRef = useRef(extent);
  extentRef.current = extent;
  const [hideFound, setHideFound] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const routeRef = useRef<string[]>([]);
  const markersRef = useRef<L.CircleMarker[]>([]);
  const flyZoomRef = useRef<number | null>(null);
  const [focusSeq, setFocusSeq] = useState(0);

  const enabledList = useMemo(() => progress.cats ?? defaultCats(places), [progress.cats, places]);
  const enabled = useMemo(() => new Set(enabledList), [enabledList]);
  const hiddenCats = useMemo(
    () => new Set(places.groups.flatMap((g) => g.categories.filter((c) => c.hidden).map((c) => c.id))),
    [places],
  );
  const foundSet = useMemo(() => new Set(progress.found), [progress.found]);
  const { base: stored, labels } = progress;
  const [hdFailed, setHdFailed] = useState<Partial<Record<HdKind, boolean>>>({});
  const hdKind = hdKindForBase(stored);
  const base: BaseMap = effectiveBase(stored, hdFailed);

  const routeCat = routeParam && catMeta.has(routeParam) ? routeParam : null;
  const collection = useMemo(
    () => resolveMapCollection({ route: routeParam, place, points: pointsParam, cat: catParam }, index),
    [routeParam, place, pointsParam, catParam, index],
  );
  const visible = useMemo(
    () => visiblePoints({ collection, routeCat, enabled, pointsByCat, catMeta, foundSet, hideFound }),
    [collection, enabled, foundSet, hideFound, pointsByCat, catMeta, routeCat],
  );
  const clustered = shouldCluster({ routeCat, hasCollection: !!collection, zoom, count: visible.length });

  const stops = useMemo(() => {
    if (!routeCat) {
      routeRef.current = [];
      return [];
    }
    const remaining = (index.trackableByCat.get(routeCat) ?? []).filter((p) => !foundSet.has(p.k));
    const next = routeRef.current.find((k) => !foundSet.has(k));
    routeRef.current = buildRoute(remaining, next);
    return routeRef.current;
  }, [routeCat, index, foundSet]);
  const searchPoints = useMemo(
    () => mapSearchCandidates(places, index, routeCat, collection?.points ?? null, hideFound, foundSet),
    [places, index, routeCat, collection, hideFound, foundSet],
  );
  const stopIdx = selectedKey ? stops.indexOf(selectedKey) : -1;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const padded = PM_BOUNDS.pad(0.1);
    const renderer = L.canvas({ tolerance: 8 });
    const map = L.map(el, {
      crs: CRS,
      minZoom: 1,
      maxZoom: 8,
      maxBounds: padded,
      preferCanvas: true,
      renderer,
      attributionControl: false,
      zoomControl: false,
    });
    L.control.zoom({ position: "bottomright", zoomInTitle: "放大", zoomOutTitle: "缩小" }).addTo(map);
    map.fitBounds(extentRef.current);
    map.whenReady(() => {
      el.dataset.mapReady = "1";
    });
    map.createPane("labels").style.zIndex = "650";
    map.getPane("labels")!.style.pointerEvents = "none";
    map.on("click", () => setSelectedKey(null));
    map.on("zoomend", () => setZoom(map.getZoom()));
    setZoom(map.getZoom());
    mapRef.current = map;
    return () => {
      L.Util.cancelAnimFrame((renderer as unknown as { _redrawRequest?: number })._redrawRequest ?? 0);
      map.remove();
      delete el.dataset.mapReady;
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let live = true;
    let layer: L.GridLayer | undefined;
    if (base === "aerial") {
      layer = L.tileLayer("/tiles-aerial/{z}/{x}/{y}.jpg", {
        tileSize: 256,
        minZoom: 1,
        maxNativeZoom: 6,
        maxZoom: 8,
        bounds: AERIAL_BOUNDS,
        noWrap: true,
      }).addTo(map);
      layer.bringToBack();
    } else {
      const kind = hdKindForBase(base)!;
      probeHdArchive(kind, getHdArchive).then((ok) => {
        if (!live) return;
        if (!ok) {
          setHdFailed((failed) => ({ ...failed, [kind]: true }));
          return;
        }
        layer = hdLayer(kind, {
          tileSize: 256,
          minZoom: 1,
          maxNativeZoom: 8,
          maxZoom: 8,
          bounds: PM_BOUNDS,
          noWrap: true,
          keepBuffer: 2,
        }).addTo(map);
        layer.on("tileerror", () => {
          if (live) setHdFailed((failed) => ({ ...failed, [kind]: true }));
        });
        layer.bringToBack();
      });
    }
    return () => {
      live = false;
      layer?.remove();
    };
  }, [base]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const labelLayer = L.layerGroup().addTo(map);
    if (labels) {
      for (const r of regions?.regions ?? []) {
        if (clustered && r.lv !== "major") continue;
        if (zoom < r.z0 || (r.z1 !== undefined && zoom > r.z1)) continue;
        const el = document.createElement("span");
        el.textContent = r.zh;
        L.marker(L.latLng(r.y, r.x), {
          icon: L.divIcon({ className: `region-label ${r.lv ?? "minor"} ${base === "map" ? "map" : "aerial"}`, html: el, iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
          pane: "labels",
        }).addTo(labelLayer);
      }
    }
    return () => {
      labelLayer.remove();
    };
  }, [regions, zoom, base, labels, clustered]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const root = L.layerGroup().addTo(map);
    const markers: L.CircleMarker[] = [];
    markersRef.current = markers;
    const radius = markerRadius(map.getZoom());
    const stroke = base !== "map" ? "#ffffff" : "#0b0e13";
    const addMarker = ({ p, color, trackable, found }: (typeof visible)[number]) => {
      const marker = L.circleMarker(
        L.latLng(p.y, p.x),
        trackable
          ? {
              radius,
              color: stroke,
              weight: base !== "map" ? 1.5 : 1,
              opacity: found ? 0.35 : 1,
              fillColor: color,
              fillOpacity: found ? 0.35 : 0.9,
              bubblingMouseEvents: false,
            }
          : {
              radius,
              color,
              weight: 2,
              opacity: 1,
              fillColor: color,
              fillOpacity: 0.25,
              bubblingMouseEvents: false,
            },
      )
        .on("click", () => (collection ? focusPoint(p) : setSelectedKey(p.k)))
        .addTo(root);
      markers.push(marker);
    };
    if (clustered) {
      const z = map.getZoom();
      const input = visible.map(({ p, color, trackable, found }) => ({ k: p.k, x: p.x, y: p.y, color, found: trackable ? found : undefined }));
      const { clusters, loose } = clusterPoints(input, z);
      for (const c of clusters) {
        const size = clusterSize(c.n);
        const el = document.createElement("div");
        el.className = `cluster-disc num${c.n >= 50 ? " lg" : ""}`;
        el.style.borderColor = c.color;
        if (c.tracked > 0) {
          el.style.setProperty("--p", String((c.found / c.tracked) * 100));
          el.title = `已找到 ${c.found}/${c.tracked}`;
        }
        el.textContent = String(c.n);
        L.marker(L.latLng(c.y, c.x), {
          icon: L.divIcon({ className: "cluster", html: el, iconSize: [size, size] }),
          keyboard: false,
        })
          .on("click", () => map.flyTo(L.latLng(c.y, c.x), z + 2))
          .addTo(root);
      }
      const looseKeys = new Set(loose);
      for (const item of visible) if (looseKeys.has(item.p.k)) addMarker(item);
    } else {
      for (const item of visible) addMarker(item);
    }
    return () => {
      root.remove();
    };
  }, [visible, base, clustered, clustered ? zoom : -1, collection]);

  useEffect(() => {
    const radius = markerRadius(zoom);
    for (const m of markersRef.current) m.setRadius(radius);
  }, [zoom]);

  const selected = selectedKey ? pointByKey.get(selectedKey) : undefined;
  useBackClose(!!selected, () => setSelectedKey(null));
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    const ring = L.circleMarker(L.latLng(selected.y, selected.x), {
      radius: markerRadius(zoom) + 4,
      color: base !== "map" ? "#ffffff" : "#0b0e13",
      weight: 3,
      fill: false,
      interactive: false,
    }).addTo(map);
    return () => {
      ring.remove();
    };
  }, [selected, base, zoom]);

  function focusPoint(p: PlacePoint): void {
    if (!enabled.has(p.c) && !hiddenCats.has(p.c)) setCats([...enabledList, p.c]);
    setSelectedKey(p.k);
    setPanelOpen(false);
    requestFly();
  }

  function requestFly(): void {
    flyZoomRef.current = 6;
    setFocusSeq((n) => n + 1);
  }

  // Keep the selected point clear of the point card and the top bar, using their rendered boxes.
  useLayoutEffect(() => {
    const map = mapRef.current;
    const wrap = containerRef.current?.parentElement;
    if (!map || !wrap || !selected) return;
    const zoom = flyZoomRef.current;
    flyZoomRef.current = null;
    const bottom = (sel: string) => {
      const el = wrap.querySelector<HTMLElement>(sel);
      return el ? el.offsetTop + el.offsetHeight : 0;
    };
    const cardEl = wrap.querySelector<HTMLElement>(".point-card");
    const size = map.getSize();
    const o = {
      size: { x: size.x, y: size.y },
      top: Math.max(bottom(".map-search"), bottom(".quick")),
      card: cardEl ? { left: cardEl.offsetLeft, right: cardEl.offsetLeft + cardEl.offsetWidth, top: cardEl.offsetTop } : null,
    };
    const ll = L.latLng(selected.y, selected.x);
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const goal = clearTarget(o);
    if (zoom !== null) {
      const shift = L.point(goal.x - size.x / 2, goal.y - size.y / 2);
      map.flyTo(map.unproject(map.project(ll, zoom).subtract(shift), zoom), zoom, { animate });
    } else {
      const at = map.latLngToContainerPoint(ll);
      if (!isClear(at, o)) map.panBy([at.x - goal.x, at.y - goal.y], { animate });
    }
  }, [selectedKey, focusSeq]);

  useEffect(() => {
    const p = place ? pointByKey.get(place) : undefined;
    if (p) focusPoint(p);
  }, [place]);

  useEffect(() => {
    if (!routeCat) return;
    if (!enabled.has(routeCat) && !hiddenCats.has(routeCat)) setCats([...enabledList, routeCat]);
    const first = index.trackableByCat.get(routeCat) ?? [];
    if (first.length) mapRef.current?.fitBounds(L.latLngBounds(first.map((p) => L.latLng(p.y, p.x))).pad(0.1));
  }, [routeCat]);

  useEffect(() => {
    if (!collection) return;
    const missing = [...new Set(collection.points.map((p) => p.c))].filter((c) => !enabled.has(c) && !hiddenCats.has(c));
    if (missing.length) setCats([...enabledList, ...missing]);
  }, [collection]);

  useEffect(() => {
    if (!collection) return;
    if (collection.points.length === 1) {
      const p = collection.points[0];
      setSelectedKey(p.k);
      requestFly();
    } else {
      setSelectedKey(null);
      mapRef.current?.fitBounds(
        L.latLngBounds(collection.points.map((p) => L.latLng(p.y, p.x))).pad(0.1),
      );
    }
  }, [collection]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || stops.length === 0) return;
    const group = L.layerGroup().addTo(map);
    const coords = stops.map((k) => pointByKey.get(k)!).map((p) => L.latLng(p.y, p.x));
    L.polyline(coords, { color: "#ff4f8b", weight: 2, interactive: false }).addTo(group);
    if (zoom >= ROUTE_LABEL_ZOOM) {
      coords.forEach((c, i) => {
        const el = document.createElement("span");
        el.textContent = String(i + 1);
        L.marker(c, {
          icon: L.divIcon({ className: "route-stop", html: el, iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
        }).addTo(group);
      });
    }
    return () => {
      group.remove();
    };
  }, [stops, zoom, pointByKey]);

  function goStop(i: number): void {
    const p = pointByKey.get(stops[i]);
    if (!p) return;
    focusPoint(p);
  }

  function togglePointFound(p: PlacePoint): void {
    const isFound = foundSet.has(p.k);
    if (routeCat && !isFound && stops.includes(p.k)) {
      const next = nextRouteStop(stops, p.k);
      toggleFound(p.k);
      if (next) {
        const target = pointByKey.get(next);
        if (target) {
          focusPoint(target);
          return;
        }
      }
      setSelectedKey(null);
      return;
    }
    toggleFound(p.k);
  }

  const routeKm = useMemo(() => routeLength(stops.map((k) => pointByKey.get(k)!)) / 1000, [stops, pointByKey]);
  const activeQuick = QUICK_LAYERS.map((q) => quickLayerIds(places, catMeta, q));

  const panel = (
    <FilterPanel
      places={places}
      index={index}
      enabled={enabled}
      enabledList={enabledList}
      hideFound={hideFound}
      onHideFound={setHideFound}
      labels={labels}
      onPick={focusPoint}
      candidates={searchPoints}
    />
  );

  return (
    <div className="map-page">
      {wide && <div className="map-panel">{panel}</div>}
      <div className={`map-wrap${routeCat || collection ? " with-strip" : ""}`}>
        <div ref={containerRef} className="map" style={{ background: BACKGROUNDS[base] }} />
        {hdKind && hdFailed[hdKind] && <div className="fc map-notice">高清底图加载失败，已切换到卫星图</div>}
        {regionsError && (
          <div className="fc map-notice regions-error">
            <ErrorState onRetry={regionsRetry} />
          </div>
        )}
        {!wide && <MapSearch points={searchPoints} index={index} onPick={focusPoint} />}
        <ScrollRow className="quick" role="group">
          {QUICK_LAYERS.map((q, i) => {
            const ids = activeQuick[i];
            const on = ids.length === enabled.size && ids.every((id) => enabled.has(id));
            return (
              <button
                key={q.label}
                className={`fc fc-chip${on && !routeCat && !collection ? " on" : ""}`}
                disabled={!!routeCat || !!collection}
                onClick={() => setCats(ids)}
              >
                {q.label}
              </button>
            );
          })}
        </ScrollRow>
        <div className="fc seg base-switch" role="group" aria-label="底图">
          {BASE_LABELS.map(([b, label]) => (
            <button
              key={b}
              className={base === b ? "on" : ""}
              aria-pressed={base === b}
              onClick={() => {
                const kind = hdKindForBase(b);
                if (kind) setHdFailed((failed) => ({ ...failed, [kind]: false }));
                setBase(b);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button className="fc extent-btn" aria-label="全图" title="全图" onClick={() => mapRef.current?.fitBounds(extent)}>
          <Icon name="extent" size={20} />
        </button>
        <Attribution wide={wide} hd={base !== "aerial"} />
        {!wide && (
          <button className="fc filter-btn" onClick={() => setPanelOpen(true)} aria-label="筛选">
            <Icon name="filter" size={20} />
          </button>
        )}
        {routeCat && (
          <div className="fc route-strip" title="路线按直线距离估算">
            <div className="route-info">
              <strong>路书 · {catMeta.get(routeCat)?.zh}</strong>
              <span className="muted">
                剩余 <span className="num">{stops.length}</span> 处 · 约 <span className="num">{routeKm.toFixed(1)}</span>{" "}
                公里（直线）
              </span>
            </div>
            <div className="route-btns">
              <button
                className="fc-icon"
                aria-label="上一个"
                disabled={stops.length === 0 || stopIdx <= 0}
                onClick={() => goStop(stopIdx - 1)}
              >
                <Icon name="chevron" size={20} className="flip" />
              </button>
              <button
                className="fc-icon"
                aria-label="下一个"
                disabled={stops.length === 0 || stopIdx >= stops.length - 1}
                onClick={() => goStop(stopIdx + 1)}
              >
                <Icon name="chevron" size={20} />
              </button>
              <button className="fc-icon" aria-label="退出" onClick={() => navigate("/map")}>
                <Icon name="close" size={20} />
              </button>
            </div>
          </div>
        )}
        {collection && (
          <div className="fc collection-strip">
            <div className="collection-info">
              <strong>
                {collection.kind === "category"
                  ? (collection.categoryId && catMeta.get(collection.categoryId)?.zh) || "点位集合"
                  : "匹配点位"}
              </strong>
              <span className="muted">
                <span className="num">{collection.points.length}</span> 个点位
              </span>
            </div>
            <ScrollRow className="collection-list">
              {collection.points.map((p) => (
                <button
                  key={p.k}
                  className={`fc-chip${selectedKey === p.k ? " on" : ""}`}
                  onClick={() => focusPoint(p)}
                >
                  {p.n}
                </button>
              ))}
            </ScrollRow>
            <button className="fc-icon" aria-label="退出" onClick={() => navigate("/map")}>
              <Icon name="close" size={20} />
            </button>
          </div>
        )}
        {selected && (
          <PointCard
            point={selected}
            meta={catMeta.get(selected.c)}
            onClose={() => setSelectedKey(null)}
            onToggleFound={() => togglePointFound(selected)}
          />
        )}
      </div>
      {!wide && panelOpen && (
        <Sheet onClose={() => setPanelOpen(false)} label="筛选">
          <CloseButton onClick={() => setPanelOpen(false)} />
          {panel}
        </Sheet>
      )}
    </div>
  );
}

function MapSearch({
  points,
  index,
  onPick,
}: {
  points: PlacePoint[];
  index: PlaceIndex;
  onPick: (p: PlacePoint) => void;
}) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchPlaces(points, index, query), [points, index, query]);
  const show = !!query.trim();
  return (
    <div className="map-search">
      <div className="search">
        <Icon name="search" size={20} className="search-icon" />
        <input
          className="input"
          type="search"
          placeholder="搜索点位或分类"
          aria-label="搜索点位"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {show && (
        <div className="map-search-results">
          {results.length === 0 && <p className="muted pad">无结果</p>}
          {results.map((p) => (
            <button
              key={p.k}
              className="row-btn"
              onClick={() => {
                onPick(p);
                setQuery("");
              }}
            >
              <span>
                {p.n}
                {showEn(p.n, p.e, index.catMeta.get(p.c)?.zh) && <span className="en block">{p.e}</span>}
              </span>
              <span className="muted">{index.catMeta.get(p.c)?.zh}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function FilterPanel(props: {
  places: PlacesData;
  index: PlaceIndex;
  enabled: Set<string>;
  enabledList: string[];
  hideFound: boolean;
  onHideFound: (v: boolean) => void;
  labels: boolean;
  onPick: (p: PlacePoint) => void;
  candidates: PlacePoint[];
}) {
  const { places, index, enabled, enabledList } = props;
  const { found } = useProgress();
  const { catMeta, trackableByCat } = index;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const foundCounts = useMemo(() => foundByCategory(found, index), [found, index]);
  const treasure = useMemo(() => treasureProgress(places, index, found), [places, index, found]);

  const results = useMemo(
    () => searchPlaces(props.candidates, index, query),
    [props.candidates, index, query],
  );

  function setMany(ids: string[], on: boolean): void {
    const rest = enabledList.filter((c) => !ids.includes(c));
    setCats(on ? [...rest, ...ids] : rest);
  }

  function toggleOpen(id: string): void {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  }

  return (
    <div className="filter-panel">
      <div className="search">
        <Icon name="search" size={20} className="search-icon" />
        <input
          className="input"
          type="search"
          placeholder="搜索点位或分类"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {query.trim() ? (
        <div className="rows">
          {results.length === 0 && <p className="muted pad">无结果</p>}
          {results.map((p) => (
            <button key={p.k} className="row-btn" onClick={() => props.onPick(p)}>
              <span>
                {p.n}
                {showEn(p.n, p.e, catMeta.get(p.c)?.zh) && <span className="en block">{p.e}</span>}
              </span>
              <span className="muted">{catMeta.get(p.c)?.zh}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="panel-label">显示</div>
          <div className="toggle-pair">
            <Toggle checked={props.hideFound} onChange={props.onHideFound}>
              隐藏已找到
            </Toggle>
            <Toggle checked={props.labels} onChange={setLabels}>
              显示地名
            </Toggle>
          </div>
          <TreasureProgress done={treasure.done} total={treasure.total} />
          <div className="panel-label between">
            <span>图层</span>
            <button className="text-btn" onClick={() => setCats([])}>
              全部关闭
            </button>
          </div>
          {places.groups.map((g) => {
            const cats = g.categories.filter((c) => !c.hidden);
            if (cats.length === 0) return null;
            const ids = cats.map((c) => c.id);
            const on = ids.filter((id) => enabled.has(id)).length;
            const t = ids.reduce((n, id) => n + (trackableByCat.get(id)?.length ?? 0), 0);
            const f = ids.reduce((n, id) => n + (foundCounts.get(id) ?? 0), 0);
            const total = cats.reduce((n, c) => n + c.count, 0);
            const isOpen = open.has(g.id);
            return (
              <section key={g.id} className="group">
                <div
                  className="group-head"
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  onClick={() => toggleOpen(g.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleOpen(g.id);
                    }
                  }}
                >
                  <Icon name="chevron" size={18} className={`chev${isOpen ? " open" : ""}`} />
                  <span className="swatch" style={{ background: g.color }} />
                  <span className="grow">{g.zh}</span>
                  <span className="num muted">{t > 0 ? `${f}/${t}` : total}</span>
                  <label className="toggle" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={g.zh}
                      checked={on === ids.length}
                      ref={(el) => {
                        if (el) el.indeterminate = on > 0 && on < ids.length;
                      }}
                      onChange={(e) => setMany(ids, e.target.checked)}
                    />
                    <span className="box" aria-hidden="true" />
                  </label>
                </div>
                {isOpen &&
                  cats.map((c) => {
                    const ct = trackableByCat.get(c.id)?.length ?? 0;
                    return (
                      <label key={c.id} className="toggle sub">
                        <input
                          type="checkbox"
                          checked={enabled.has(c.id)}
                          onChange={(e) => setMany([c.id], e.target.checked)}
                        />
                        <span className="box" aria-hidden="true" />
                        <span className="toggle-label grow">{c.zh}</span>
                        <span className="muted num">{ct > 0 ? `${foundCounts.get(c.id) ?? 0}/${ct}` : c.count}</span>
                      </label>
                    );
                  })}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
