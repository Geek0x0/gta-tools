import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { VcCredit } from "../components/VcCredit";
import { MapRowLink, PageHeader, SignHeading } from "../components/ui";
import { showEn } from "../lib/places";
import { loadGangs, useAsync } from "../lib/data";
import { findVcGang, loadVcGangs } from "../lib/vicecity";
import type { VcGang } from "../lib/vicecity";

export function GuideGangsPage() {
  const { data, loading, error, retry } = useAsync(loadGangs);
  const [vc, setVc] = useState<VcGang[] | null>(null);
  useEffect(() => {
    loadVcGangs().then(setVc);
  }, []);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;

  return (
    <div className="page">
      <Link to="/guide" className="back">
        返回攻略
      </Link>
      <PageHeader title="帮派据点" />
      {data.gangs.map((g) => {
        const info = vc ? findVcGang(vc, g.en) : null;
        return (
          <section key={g.en} className="block-section">
            <SignHeading sub={g.zh !== g.en ? <span className="en">{g.en}</span> : undefined}>{g.zh}</SignHeading>
            {info && info.members.length > 0 && (
              <p className="muted">成员：{info.members.map((m) => m.name).join("、")}</p>
            )}
            {info && info.allies.length > 0 && <p className="muted">盟友：{info.allies.join("、")}</p>}
            <div className="rows cols-2">
              {g.ops.map((op) => {
                const body = (
                  <>
                    <div className="primary">
                      {op.zh} {showEn(op.zh, op.en) && <span className="en">{op.en}</span>}
                    </div>
                    <div className="desc">{op.desc}</div>
                    {op.valuables !== null && (
                      <div className="muted">
                        关键贵重物品 <span className="num">{op.valuables}</span> 件
                      </div>
                    )}
                  </>
                );
                return op.place ? (
                  <MapRowLink key={op.id} to={`/map?place=${encodeURIComponent(op.place)}`}>
                    {body}
                  </MapRowLink>
                ) : (
                  <div key={op.id} className="row">
                    <div className="grow">
                      {body}
                      <div className="muted">暂无坐标</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <VcCredit leonida vc={!!vc} />
    </div>
  );
}
