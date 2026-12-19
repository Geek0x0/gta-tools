import { lazy, Suspense, useRef } from "react";
import { Link, NavLink, Navigate, Route, Routes } from "react-router";
import { LoadingState } from "./components/AsyncState";
import { Icon } from "./components/icons";
import type { IconName } from "./components/icons";
import { FirstRunTips } from "./components/FirstRunTips";
import { GlobalSearch } from "./components/GlobalSearch";
import { Logo, Progress } from "./components/ui";
import { loadProgressIndex, useAsync } from "./lib/data";
import { summarizeProgress } from "./lib/progress";
import { useScrollRestore } from "./lib/scroll";
import { useReplaceOverlayLinks } from "./lib/useBackClose";
import { useProgress, useStorageError } from "./lib/store";

const MapPage = lazy(() => import("./pages/MapPage").then((m) => ({ default: m.MapPage })));
const CatalogPage = lazy(() => import("./pages/CatalogPage").then((m) => ({ default: m.CatalogPage })));
const CatalogHubPage = lazy(() => import("./pages/CatalogHubPage").then((m) => ({ default: m.CatalogHubPage })));
const CollectPage = lazy(() => import("./pages/CollectPage").then((m) => ({ default: m.CollectPage })));
const PlatinumPage = lazy(() => import("./pages/PlatinumPage").then((m) => ({ default: m.PlatinumPage })));
const GuidePage = lazy(() => import("./pages/GuidePage").then((m) => ({ default: m.GuidePage })));
const GuideStoryPage = lazy(() => import("./pages/GuideStoryPage").then((m) => ({ default: m.GuideStoryPage })));
const GuideGangsPage = lazy(() => import("./pages/GuideGangsPage").then((m) => ({ default: m.GuideGangsPage })));
const GuideCodesPage = lazy(() =>
  import("./pages/GuidePlacesPage").then((m) => ({ default: m.GuideCodesPage })),
);
const GuideRobberiesPage = lazy(() =>
  import("./pages/GuidePlacesPage").then((m) => ({ default: m.GuideRobberiesPage })),
);
const GuideCheatsPage = lazy(() => import("./pages/GuideCheatsPage").then((m) => ({ default: m.GuideCheatsPage })));
const GuideWeaponsPage = lazy(() =>
  import("./pages/GuideWeaponsPage").then((m) => ({ default: m.GuideWeaponsPage })),
);
const GuideVehiclesPage = lazy(() =>
  import("./pages/GuideVehiclesPage").then((m) => ({ default: m.GuideVehiclesPage })),
);
const MorePage = lazy(() => import("./pages/MorePage").then((m) => ({ default: m.MorePage })));

const NAV: [string, string, IconName][] = [
  ["/map", "地图", "map"],
  ["/collect", "收集", "collect"],
  ["/guide", "攻略", "guide"],
  ["/catalog", "图鉴", "catalog"],
  ["/more", "更多", "more"],
];

function StorageWarning() {
  const error = useStorageError();
  if (!error) return null;
  return (
    <div className="storage-warning" role="alert">
      进度仅保存在当前页面，刷新会丢失
    </div>
  );
}

function RailProgress() {
  const { found } = useProgress();
  const { data: index } = useAsync(loadProgressIndex);
  const summary = index ? summarizeProgress(found, [], index) : null;
  if (!summary) return null;
  return (
    <div className="rail-progress">
      <div className="num rail-value">
        {summary.found}
        <span className="muted">/{summary.foundTotal}</span>
      </div>
      <Progress value={summary.found} total={summary.foundTotal} />
      <div className="muted rail-caption">已找到</div>
    </div>
  );
}

function MobileProgress() {
  const { found } = useProgress();
  const { data: index } = useAsync(loadProgressIndex);
  const summary = index ? summarizeProgress(found, [], index) : null;
  if (!summary) return null;
  // floor so it never reads 100% before completion
  const pct = summary.foundTotal ? Math.floor((summary.found / summary.foundTotal) * 100) : 0;
  return (
    <Link
      to="/more"
      className="mobile-progress"
      aria-label="查看总进度"
      title={`已找到 ${summary.found}/${summary.foundTotal}`}
    >
      <span className="num mobile-progress-value">{pct}%</span>
      <span>进度</span>
    </Link>
  );
}

export function App() {
  const mainRef = useRef<HTMLElement>(null);
  useScrollRestore(mainRef);
  useReplaceOverlayLinks();
  return (
    <div className="app">
      <nav className="nav">
        <Link to="/map" className="brand" aria-label="GTA 6 工具箱" title="GTA 6 工具箱">
          <Logo />
        </Link>
        {NAV.map(([to, label, icon]) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "active" : undefined)}>
            <Icon name={icon} size={22} />
            <span>{label}</span>
          </NavLink>
        ))}
        <GlobalSearch />
        <RailProgress />
        <MobileProgress />
      </nav>
      <StorageWarning />
      <FirstRunTips />
      <main className="main" ref={mainRef}>
        <Suspense fallback={<LoadingState label="加载页面" />}>
          <Routes>
            <Route path="/" element={<Navigate to="/map" replace />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/collect" element={<CollectPage />} />
            <Route path="/collect/:categoryId" element={<CollectPage />} />
            <Route path="/platinum" element={<PlatinumPage />} />
            <Route path="/guide" element={<GuidePage />} />
            <Route path="/guide/story" element={<GuideStoryPage />} />
            <Route path="/guide/gangs" element={<GuideGangsPage />} />
            <Route path="/guide/robberies" element={<GuideRobberiesPage />} />
            <Route path="/guide/codes" element={<GuideCodesPage />} />
            <Route path="/guide/cheats" element={<GuideCheatsPage />} />
            <Route path="/guide/weapons" element={<GuideWeaponsPage />} />
            <Route path="/guide/vehicles" element={<GuideVehiclesPage />} />
            <Route path="/gangs" element={<Navigate to="/guide/gangs" replace />} />
            <Route path="/catalog" element={<CatalogHubPage />} />
            <Route path="/catalog/:tab" element={<CatalogPage />} />
            <Route path="/more" element={<MorePage />} />
            <Route path="*" element={<Navigate to="/map" replace />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}
