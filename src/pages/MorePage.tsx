import { useEffect, useRef, useState } from "react";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { PageHeader, SignHeading } from "../components/ui";
import { loadProgressIndex, useAsync } from "../lib/data";
import { summarizeProgress, validProgressSets } from "../lib/progress";
import { exportJson, importJson, pruneProgress, reset, useProgress } from "../lib/store";
import type { ImportResult } from "../lib/store";
import { loadVcGangs } from "../lib/vicecity";

const SOURCES = (snapshot: string | undefined): [string, string, string][] => [
  [
    "LeonidaPedia",
    "卫星图、商店图鉴、菜单数据、游戏文本、剧情文本、动物/载具/武器图片（游戏版本 1.0.2.1）",
    "https://leonidapedia.wiki/downloads/",
  ],
  [
    "GTAVIMap by jeanropke",
    `点位数据与中文译名，快照日期 ${snapshot ?? "-"}；高清底图（日间/夜间，直接从其 CDN 加载）`,
    "https://jeanropke.github.io/GTAVIMap/",
  ],
  ["vi-data (ragetools)", "服饰、发色、妆容和美甲的色块", "https://github.com/ragetools/vi-data"],
  ["GTA VI Landmarks Data (CC BY 4.0)", "地标数据，经 GTA6Help gta6-leonida-data 获取", "https://map.gtadb.org"],
  ["GTA6Help", "手表与服饰图片", "https://gta6help.com"],
  ["GTA Wardrobe", "发型、胡须、穿孔、牙套、纹身图片；手表和服饰缺失图片的部分补齐", "https://gtawardrobe.com"],
];

export function importFeedback(result: ImportResult): string {
  if (result.ok) return "导入成功";
  return result.reason === "invalid" ? "文件格式不正确" : "导入成功，但本地存储不可用，刷新后会丢失";
}

export function MorePage() {
  const { found, owned } = useProgress();
  const { data: index, loading, error, retry } = useAsync(loadProgressIndex);
  const summary = index ? summarizeProgress(found, owned, index) : null;
  const fileRef = useRef<HTMLInputElement>(null);
  const [vcOk, setVcOk] = useState<boolean | null>(null);

  useEffect(() => {
    loadVcGangs().then((r) => setVcOk(r !== null));
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;

  function download(): void {
    const blob = new Blob([JSON.stringify(exportJson(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gta-tools-progress.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function upload(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      alert(importFeedback(importJson(JSON.parse(await file.text()))));
    } catch {
      alert("文件格式不正确");
    }
    if (fileRef.current) fileRef.current.value = "";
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
          <div className="row">
            <div className="row-gap">
              <button className="btn" onClick={download}>
                导出进度
              </button>
              <button className="btn" onClick={() => fileRef.current?.click()}>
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
        </div>
      </section>
      <section className="section">
        <SignHeading>数据来源</SignHeading>
        <div className="rows">
          {SOURCES(index?.snapshot).map(([name, what, url]) => (
            <div key={url} className="row">
              <div className="grow">
                <a href={url} target="_blank" rel="noreferrer">
                  {name}
                </a>
                <div className="muted">{what}</div>
              </div>
            </div>
          ))}
          <div className="row">
            <div className="grow">
              <a href="https://vice.city" target="_blank" rel="noreferrer">
                vice.city API
              </a>
              <div className="muted">服饰、载具、帮派数据；纹身、发型补充图片</div>
            </div>
            <span>{vcOk === null ? "检测中" : vcOk ? "已连接" : "未配置 API key"}</span>
          </div>
        </div>
      </section>
      <p className="muted">角色归属（Jason/Lucia）由物品标签推断，可能有误。</p>
      <p className="muted">非官方粉丝工具，与 Rockstar Games / Take-Two 无关。</p>
    </div>
  );
}
