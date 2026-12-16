import { useEffect, useRef, useState } from "react";
import { PageHeader, SignHeading } from "../components/ui";
import { loadPlaces, useAsync } from "../lib/data";
import { exportJson, importJson, reset, useProgress } from "../lib/store";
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
  ["GTA Wardrobe", "GTA6Help 缺失的 2 个 Takio Digital Watch 配色图片", "https://gtawardrobe.com"],
];

export function MorePage() {
  const { found, owned } = useProgress();
  const { data: places } = useAsync(loadPlaces);
  const fileRef = useRef<HTMLInputElement>(null);
  const [vcOk, setVcOk] = useState<boolean | null>(null);

  useEffect(() => {
    loadVcGangs().then((r) => setVcOk(r !== null));
  }, []);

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
      const ok = importJson(JSON.parse(await file.text()));
      alert(ok ? "导入成功" : "文件格式不正确");
    } catch {
      alert("文件格式不正确");
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="page">
      <PageHeader title="更多" />
      <section className="section">
        <SignHeading>进度</SignHeading>
        <div className="rows">
          <div className="row">
            <div className="grow">
              已找到 <span className="num">{found.length}</span> 个点位，已拥有 <span className="num">{owned.length}</span> 件物品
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
          {SOURCES(places?.snapshot).map(([name, what, url]) => (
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
              <div className="muted">服饰图片、载具高清图、帮派成员</div>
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
