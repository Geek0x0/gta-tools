import { useEffect, useRef, useState } from "react";
import { Link, useInRouterContext } from "react-router";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { PageHeader, SignHeading } from "../components/ui";
import { useBackClose } from "../lib/useBackClose";
import { loadProgressIndex, useAsync } from "../lib/data";
import { summarizeProgress, validProgressSets } from "../lib/progress";
import {
  exportJson,
  getLastExport,
  importJson,
  markExported,
  parseImport,
  pruneProgress,
  reset,
  useProgress,
  useStorageError,
} from "../lib/store";
import type { ImportMode, ImportResult } from "../lib/store";
import { loadVcGangs } from "../lib/vicecity";
import { APP_COMMIT, APP_VERSION } from "../lib/version";

type Source = [name: string, what: string, url: string];

const PRIMARY_SOURCES = (snapshot: string | undefined): Source[] => [
  [
    "LeonidaPedia",
    "卫星图、图鉴、商店、菜单、文本与图片（游戏版本 1.0.2.1）",
    "https://leonidapedia.wiki/downloads/",
  ],
  [
    "GTAVIMap by jeanropke",
    `点位与中文译名，快照日期 ${snapshot ?? "-"}；高清底图（CDN）`,
    "https://jeanropke.github.io/GTAVIMap/",
  ],
];

const SECONDARY_SOURCES: Source[] = [
  ["vi-data (ragetools)", "服饰、发色、妆容、美甲色块", "https://github.com/ragetools/vi-data"],
  ["gta-6-map.com", "精选载具点位", "https://gta-6-map.com/"],
  ["GTA VI Landmarks Data (CC BY 4.0)", "地标数据（经 GTA6Help 获取）", "https://map.gtadb.org"],
  ["GTA6Help", "手表与服饰图片", "https://gta6help.com"],
  ["GTA Wardrobe", "发型、胡须、穿孔、牙套、纹身图片；补全手表与服饰缺图", "https://gtawardrobe.com"],
];

function SourceRow({ source }: { source: Source }) {
  const [name, what, url] = source;
  return (
    <div className="row">
      <div className="grow">
        <a href={url} target="_blank" rel="noreferrer">
          {name}
        </a>
        <div className="muted">{what}</div>
      </div>
    </div>
  );
}

export function importFeedback(result: ImportResult): string {
  if (result.ok) return "导入成功";
  return result.reason === "invalid" ? "文件格式不正确" : "导入成功，但本地存储不可用，刷新后会丢失";
}

type ParsedImport = NonNullable<ReturnType<typeof parseImport>>;

export function MorePage() {
  const inRouter = useInRouterContext();
  const { found, owned } = useProgress();
  const storageError = useStorageError();
  const { data: index, loading, error, retry } = useAsync(loadProgressIndex);
  const summary = index ? summarizeProgress(found, owned, index) : null;
  const fileRef = useRef<HTMLInputElement>(null);
  const importBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [vcOk, setVcOk] = useState<boolean | null>(null);
  const [lastExport, setLastExport] = useState<string | null>(() => getLastExport());
  const [pendingImport, setPendingImport] = useState<ParsedImport | null>(null);
  useBackClose(!!pendingImport, () => setPendingImport(null));
  const hasProgress = found.length > 0 || owned.length > 0;

  useEffect(() => {
    loadVcGangs().then((r) => setVcOk(r !== null));
  }, []);

  useEffect(() => {
    if (!pendingImport) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const dialogEl = dialog;
    const buttons = () => Array.from(dialogEl.querySelectorAll<HTMLButtonElement>("button:not([disabled])"));
    buttons()[0]?.focus();

    function onKeyDown(e: KeyboardEvent): void {
      if (e.key === "Escape") {
        e.preventDefault();
        setPendingImport(null);
        return;
      }
      if (e.key !== "Tab") return;
      const items = buttons();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !dialogEl.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialogEl.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      importBtnRef.current?.focus();
    };
  }, [pendingImport]);

  function download(): void {
    const blob = new Blob([JSON.stringify(exportJson(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gta-tools-progress.json";
    a.click();
    URL.revokeObjectURL(a.href);
    const timestamp = markExported();
    if (timestamp) setLastExport(timestamp);
  }

  async function upload(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const parsed = parseImport(JSON.parse(await file.text()));
      if (!parsed) {
        alert("文件格式不正确");
        return;
      }
      setPendingImport(parsed);
    } catch {
      alert("文件格式不正确");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function finishImport(mode: ImportMode): void {
    if (!pendingImport) return;
    alert(importFeedback(importJson(pendingImport, mode)));
    setPendingImport(null);
  }

  function cancelImport(): void {
    setPendingImport(null);
  }

  function prune(): void {
    if (!index) return;
    const valid = validProgressSets(index);
    const ok = pruneProgress(valid.found, valid.owned);
    alert(ok ? "已清理失效进度" : "已清理失效进度，但本地存储不可用，刷新后会丢失");
  }

  return (
    <div className="page">
      <PageHeader title="更多" />
      <section className="section">
        <SignHeading>进度</SignHeading>
        {loading && <LoadingState />}
        {error && <ErrorState onRetry={retry} />}
        <div className="rows">
          <div className="row">
            <div className="grow">
              已找到{" "}
              <span className="num">
                {summary ? `${summary.found}/${summary.foundTotal}` : found.length}
              </span>{" "}
              个点位，已拥有{" "}
              <span className="num">
                {summary ? `${summary.owned}/${summary.ownedTotal}` : owned.length}
              </span>{" "}
              件物品
              {summary && summary.unknownFound + summary.unknownOwned > 0 && (
                <div className="muted">
                  失效点位 <span className="num">{summary.unknownFound}</span> 个、失效物品{" "}
                  <span className="num">{summary.unknownOwned}</span> 件
                </div>
              )}
            </div>
          </div>
          {inRouter ? (
            <Link to="/platinum" className="row row-link">
              <div className="grow">
                白金 100% 清单<div className="muted">35 项完整清单，自动同步可统计项</div>
              </div>
              <span className="num">›</span>
            </Link>
          ) : (
            <a href="/platinum" className="row row-link">
              <div className="grow">
                白金 100% 清单<div className="muted">35 项完整清单，自动同步可统计项</div>
              </div>
              <span className="num">›</span>
            </a>
          )}
          <div className="row">
            <div className="row-gap">
              <button className="btn" onClick={download}>
                导出进度
              </button>
              <button ref={importBtnRef} className="btn" onClick={() => fileRef.current?.click()}>
                导入进度
              </button>
              {summary && summary.unknownFound + summary.unknownOwned > 0 && (
                <button className="btn" onClick={prune}>
                  清理失效进度
                </button>
              )}
              <button
                className="btn danger"
                onClick={() => {
                  if (confirm("确定要清空所有进度吗？此操作无法撤销。")) reset();
                }}
              >
                重置进度
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => void upload(e.target.files?.[0])}
            />
          </div>
          <div className="row">
            <div className="grow">
              <div>
                存储位置：<span>{storageError ? "本地存储不可用" : "本地浏览器"}</span>
              </div>
              <div className="muted">{`上次导出：${lastExport ?? "尚未导出"}`}</div>
              {hasProgress && !lastExport && (
                <div className="muted">建议导出进度备份，以免本地数据丢失。</div>
              )}
            </div>
          </div>
        </div>
      </section>
      <section className="section">
        <SignHeading>攻略</SignHeading>
        <div className="rows">
          {inRouter ? (
            <Link to="/guide/weapons" className="row row-link">
              <div className="grow">
                <div className="primary">武器获取攻略</div>
                <div className="muted">192 把武器 · 价格、解锁与位置</div>
              </div>
            </Link>
          ) : (
            <a href="/guide/weapons" className="row row-link">
              <div className="grow">
                <div className="primary">武器获取攻略</div>
                <div className="muted">192 把武器 · 价格、解锁与位置</div>
              </div>
            </a>
          )}
          {inRouter ? (
            <Link to="/guide/vehicles" className="row row-link">
              <div className="grow">
                <div className="primary">车辆获取指南</div>
                <div className="muted">594 辆车 · 获取方式与位置</div>
              </div>
            </Link>
          ) : (
            <a href="/guide/vehicles" className="row row-link">
              <div className="grow">
                <div className="primary">车辆获取指南</div>
                <div className="muted">594 辆车 · 获取方式与位置</div>
              </div>
            </a>
          )}
        </div>
      </section>
      <section className="section">
        <SignHeading>数据来源</SignHeading>
        <div className="rows">
          {PRIMARY_SOURCES(index?.snapshot).map((source) => (
            <SourceRow key={source[2]} source={source} />
          ))}
          <div className="row">
            <div className="grow">
              <a href="https://vice.city" target="_blank" rel="noreferrer">
                vice.city API
              </a>
              <div className="muted">在线补充图片与角色索引</div>
            </div>
            <span>{vcOk === null ? "检测中" : vcOk ? "已连接" : "未配置 API key"}</span>
          </div>
          <details className="source-more">
            <summary>其他来源（{SECONDARY_SOURCES.length}）</summary>
            <div className="rows">
              {SECONDARY_SOURCES.map((source) => (
                <SourceRow key={source[2]} source={source} />
              ))}
            </div>
          </details>
        </div>
      </section>
      <p className="muted">角色归属（Jason/Lucia）由物品标签推断，可能有误。</p>
      <p className="muted">非官方粉丝工具，与 Rockstar Games / Take-Two 无关。</p>
      <p className="muted fine">
        版本 v{APP_VERSION} · 构建 {APP_COMMIT}
      </p>
      {pendingImport && (
        <div className="backdrop" onClick={cancelImport}>
          <div
            ref={dialogRef}
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-head">
              <h2 id="import-dialog-title">确认导入进度</h2>
            </div>
            <p>
              导入文件包含 <span className="num">{pendingImport.found.length}</span> 个已找到点位、
              <span className="num">{pendingImport.owned.length}</span> 件已拥有物品。
            </p>
            <div className="row-gap">
              <button className="btn" onClick={() => finishImport("merge")}>
                合并导入
              </button>
              <button className="btn" onClick={() => finishImport("replace")}>
                覆盖导入
              </button>
              <button className="btn" onClick={cancelImport}>
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
