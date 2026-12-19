import { Fragment, useMemo } from "react";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { HubHero, PageHeader, Progress, SignHeading } from "../components/ui";
import { PLATINUM_GROUPS, PLATINUM_REQUIREMENTS, PLATINUM_SOURCES, PLATINUM_TOTAL } from "../data/platinum";
import type { PlatinumRequirement, PlatinumUnit } from "../data/platinum";
import type { PlacesData } from "../data/types";
import { loadPlaces, useAsync } from "../lib/data";
import { showEn, usePlaceIndex } from "../lib/places";
import { platinumProgress } from "../lib/platinum";
import type { PlatinumRowState } from "../lib/platinum";
import { setPlatinumManual, useProgress } from "../lib/store";

function formatValue(n: number, unit: PlatinumUnit): string {
  return unit === "money" ? `$${n.toLocaleString("en-US")}` : String(n);
}

function formatRange(done: number, target: number, unit: PlatinumUnit): string {
  const sep = unit === "money" ? " / " : "/";
  return `${formatValue(done, unit)}${sep}${formatValue(target, unit)}`;
}

function PlatinumRow({ req, state, manual }: { req: PlatinumRequirement; state: PlatinumRowState; manual: number | undefined }) {
  const en = showEn(req.zh, req.en);
  const isAuto = Boolean(req.auto);
  const isMoney = req.unit === "money";
  const input = (
    <input
      className="platinum-input"
      type="number"
      min={0}
      max={req.target}
      step={isMoney ? 1000 : 1}
      placeholder={isMoney ? "已完成金额" : "已完成数量"}
      aria-label={`${req.zh}手动进度`}
      value={manual ?? ""}
      onChange={(e) => setPlatinumManual(req.id, Number(e.target.value || 0), req.target)}
    />
  );
  return (
    <div className="row platinum-row" data-testid="platinum-row">
      <div className="grow platinum-main">
        <div>
          {req.zh}
          {en && <span className="muted"> {en}</span>}
        </div>
        {req.note && <div className="muted">{req.note}</div>}
        {isAuto && state.manual > 0 && (
          <div className="muted">
            含手动 {formatValue(state.manual, req.unit)}，当前 {formatRange(state.done, req.target, req.unit)}
          </div>
        )}
      </div>
      <span className="num platinum-count">
        {isAuto
          ? `${formatValue(state.autoDone, req.unit)}/${formatValue(req.target, req.unit)}`
          : formatRange(state.done, req.target, req.unit)}
      </span>
      <span className="badge">{isAuto ? "自动" : "手动"}</span>
      {isAuto ? (
        <details className="platinum-extra">
          <summary className="muted">补充记录</summary>
          {input}
        </details>
      ) : (
        input
      )}
      <Progress value={Math.min(state.done, req.target)} total={req.target} edge />
    </div>
  );
}

function Checklist({ places }: { places: PlacesData }) {
  const index = usePlaceIndex(places);
  const { found, platinumManual } = useProgress();
  const foundMap = useMemo(() => Object.fromEntries(found.map((k) => [k, true] as const)), [found]);
  const { rows, completed, total } = platinumProgress(places, index, foundMap, platinumManual);
  const stateById = new Map(rows.map((r) => [r.id, r]));
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="page hub">
      <PageHeader title="白金 100%" sub={`${PLATINUM_TOTAL} 项完整清单`} />
      <HubHero value={`${completed}/${total}`} caption="已完成" progress={{ value: completed, total }} />
      <div className="muted platinum-percent" data-testid="platinum-percent">
        总体进度 {pct}%
      </div>
      <p className="muted platinum-note">
        自动统计为参考，可展开“补充记录”手动覆盖；阈值以当前版本攻略为准。
      </p>
      {Object.entries(PLATINUM_GROUPS).map(([groupId, label]) => (
        <section key={groupId}>
          <SignHeading>{label}</SignHeading>
          <div className="rows">
            {PLATINUM_REQUIREMENTS.filter((req) => req.group === groupId).map((req) => (
              <PlatinumRow key={req.id} req={req} state={stateById.get(req.id)!} manual={platinumManual[req.id]} />
            ))}
          </div>
        </section>
      ))}
      <section className="section">
        <SignHeading>数据来源</SignHeading>
        <p className="muted">
          {PLATINUM_SOURCES.map((source, i) => (
            <Fragment key={source.url}>
              {i > 0 && " · "}
              <a href={source.url} target="_blank" rel="noreferrer" className="muted">
                {source.label}
              </a>
            </Fragment>
          ))}
        </p>
        <p className="muted">手动记录仅保存在本地，可在更多页导出备份。</p>
      </section>
    </div>
  );
}

export function PlatinumPage() {
  const { data: places, loading, error, retry } = useAsync(loadPlaces);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!places) return <LoadingState />;
  return <Checklist places={places} />;
}
