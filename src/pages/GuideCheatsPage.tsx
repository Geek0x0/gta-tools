import { ErrorState, LoadingState } from "../components/AsyncState";
import { Link } from "react-router";
import taxonomy from "../../scripts/spec/catalog-taxonomy.json";
import { PageHeader, SignHeading } from "../components/ui";
import { showEn } from "../lib/places";
import { loadCheats, useAsync } from "../lib/data";

const ARROWS: Record<string, string> = { Up: "\u2191", Down: "\u2193", Left: "\u2190", Right: "\u2192" };

export function GuideCheatsPage() {
  const { data, loading, error, retry } = useAsync(loadCheats);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;

  return (
    <div className="page">
      <Link to="/guide" className="back">
        返回攻略
      </Link>
      <PageHeader title="作弊码" sub="拿出手机后按住 LB+RB（PS5 为 L1+R1），再依次按下方向键。" />
      {taxonomy.cheats.categories.map((cat) => {
        const list = data.cheats.filter((c) => c.cat === cat.id);
        if (list.length === 0) return null;
        return (
          <section key={cat.id}>
            <SignHeading>{cat.zh}</SignHeading>
            <div className="rows">
              {list.map((c) => (
                <div key={c.id} className="row cheat">
                  <div className="grow">
                    <div className="primary">
                      {c.zh} {showEn(c.zh, c.en) && <span className="en">{c.en}</span>}
                    </div>
                    <div className="desc">{c.effect}</div>
                    <div className="muted">解锁条件：{c.unlock}</div>
                  </div>
                  <div className="keys" aria-label={c.dpad.join(" ")}>
                    {c.dpad.map((d, i) => (
                      <span key={i} className="key num">
                        {ARROWS[d] ?? d}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
