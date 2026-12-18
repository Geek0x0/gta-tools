import { lazy, Suspense, useEffect, useRef } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigationType } from "react-router";
import { LoadingState } from "./components/AsyncState";
import { Icon } from "./components/icons";
import type { IconName } from "./components/icons";
import { FirstRunTips } from "./components/FirstRunTips";
import { Logo, Progress } from "./components/ui";
import { loadProgressIndex, useAsync } from "./lib/data";
import { getSessionStorage, readNavState, writeNavState } from "./lib/navState";
import { summarizeProgress } from "./lib/progress";
import { useProgress, useStorageError } from "./lib/store";

const MapPage = lazy(() => import("./pages/MapPage").then((m) => ({ default: m.MapPage })));
const CatalogPage = lazy(() => import("./pages/CatalogPage").then((m) => ({ default: m.CatalogPage })));
const CatalogHubPage = lazy(() => import("./pages/CatalogHubPage").then((m) => ({ default: m.CatalogHubPage })));
const CollectPage = lazy(() => import("./pages/CollectPage").then((m) => ({ default: m.CollectPage })));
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
  return (
    <Link to="/more" className="mobile-progress" aria-label="查看总进度">
      总进度 {summary.found}/{summary.foundTotal}
    </Link>
  );
}

function useScrollRestore(ref: React.RefObject<HTMLElement | null>): void {
  const location = useLocation();
  const type = useNavigationType();
  const key = `scroll:${location.key}:${location.pathname}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    let timer = 0;
    let last = type === "POP" ? readNavState(getSessionStorage(), key, 0) : 0;
    if (type === "POP") {
      const target = readNavState(getSessionStorage(), key, 0);
      const started = performance.now();
      const attempt = () => {
        el.scrollTop = target;
        if (Math.abs(el.scrollTop - target) > 1 && performance.now() - started < 1000) frame = requestAnimationFrame(attempt);
      };
      frame = requestAnimationFrame(attempt);
    } else {
      el.scrollTop = 0;
    }
    const onScroll = () => {
      last = el.scrollTop;
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = 0;
        writeNavState(getSessionStorage(), key, last);
      }, 100);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      writeNavState(getSessionStorage(), key, last);
      el.removeEventListener("scroll", onScroll);
    };
  }, [key, type, ref]);
}

export function App() {
  const mainRef = useRef<HTMLElement>(null);
  useScrollRestore(mainRef);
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
            <Route path="/guide" element={<GuidePage />} />
            <Route path="/guide/story" element={<GuideStoryPage />} />
            <Route path="/guide/gangs" element={<GuideGangsPage />} />
            <Route path="/guide/robberies" element={<GuideRobberiesPage />} />
            <Route path="/guide/codes" element={<GuideCodesPage />} />
            <Route path="/guide/cheats" element={<GuideCheatsPage />} />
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
