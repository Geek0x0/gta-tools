import { Link } from "react-router";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { Icon } from "../components/icons";
import { PageHeader, SignHeading, Tabs } from "../components/ui";
import { loadStory, loadStoryGuide, useAsync } from "../lib/data";
import { useNavState } from "../lib/navState";
import { showEn } from "../lib/places";
import { GUIDE_KIND_LABELS, relatedMissions } from "../lib/storyGuide";

function Disclosure({
  title,
  items,
  open,
  onToggle,
  children,
}: {
  title: string;
  items: string[];
  open: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="disclosure">
      <button className="disclosure-btn" aria-expanded={open} onClick={onToggle}>
        <Icon name="chevron" size={16} className={`chev${open ? " open" : ""}`} />
        {title} <span className="num">{items.length}</span>
      </button>
      {open && (
        <>
          <ol>
            {items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          {children}
        </>
      )}
    </div>
  );
}

export function GuideStoryPage() {
  const storyState = useAsync(loadStory);
  const guideState = useAsync(loadStoryGuide);
  const [chapter, setChapter] = useNavState("chapter", 1);
  const [open, setOpen] = useNavState<string[]>("open", []);
  if (storyState.loading) return <LoadingState />;
  if (storyState.error) return <ErrorState onRetry={storyState.retry} />;
  const data = storyState.data;
  if (!data) return <LoadingState />;
  const guide = guideState.data;

  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const c = data.chapters.find((x) => x.n === chapter) ?? data.chapters[0];
  const chapterGuide = guide?.chapters.find((g) => g.n === c.n);

  return (
    <div className="page">
      <Link to="/guide" className="back">
        返回攻略
      </Link>
      <PageHeader title="章节攻略" sub="标题、剧情概要和任务目标均为游戏内文本；目标按脚本顺序排列，可能与实际流程略有出入。" />
      {guideState.error && <ErrorState onRetry={guideState.retry} />}
      <Tabs
        value={String(c.n)}
        onChange={(id) => setChapter(Number(id))}
        options={data.chapters.map((x) => ({ id: String(x.n), label: `第${x.n}章` }))}
      />
      <SignHeading sub={<span className="en">{c.en}</span>}>第 {c.n} 章</SignHeading>
      {chapterGuide && chapterGuide.items.length > 0 && (
        <section className="story-guide" aria-labelledby="story-guide-title">
          <div className="story-guide-head">
            <h2 id="story-guide-title">本章必做与注意</h2>
            <span className="muted">
              更新于 {guide?.updated} · 内容来自小红书玩家笔记与公开攻略站，版本更新后可能变化，以游戏内为准
            </span>
          </div>
          <div className="guide-items">
            {chapterGuide.items.map((item) => {
              const linked = relatedMissions(item, c.missions);
              return (
                <article key={item.id} className={`guide-item guide-${item.kind}`}>
                  <div className="guide-item-head">
                    <span className={`guide-kind guide-kind-${item.kind}`}>{GUIDE_KIND_LABELS[item.kind]}</span>
                    <h3>{item.title}</h3>
                  </div>
                  <p className="desc">{item.body}</p>
                  {linked.length > 0 && (
                    <div className="guide-missions">相关任务：{linked.map((m) => m.zh).join("、")}</div>
                  )}
                  <div className="guide-sources">
                    <span className="muted">来源：</span>
                    {item.sources.map((s) => (
                      <span key={s.url ?? s.noteId} className="guide-source">
                        {s.author}《{s.title}》
                        {s.url ? (
                          <a className="guide-source-link" href={s.url} target="_blank" rel="noreferrer">
                            {new URL(s.url).hostname.replace(/^www\./, "")}
                          </a>
                        ) : (
                          <span className="guide-note-id" title={`笔记 ID：${s.noteId}`}>小红书</span>
                        )}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <div className="rows">
        {c.missions.map((m, i) => (
          <div key={m.id} className="row top">
            <span className="hub-index num">{String(i + 1).padStart(2, "0")}</span>
            <div className="grow">
              <div className="primary">
                {m.zh} {showEn(m.zh, m.en) && <span className="en">{m.en}</span>}
              </div>
              <div className="desc">{m.desc}</div>
              {m.obj && (
                <Disclosure title="任务目标" items={m.obj} open={open.includes(`obj:${m.id}`)} onToggle={() => toggle(`obj:${m.id}`)}>
                  {m.fail && (
                    <Disclosure title="失败条件" items={m.fail} open={open.includes(`fail:${m.id}`)} onToggle={() => toggle(`fail:${m.id}`)} />
                  )}
                </Disclosure>
              )}
              {!m.obj && m.fail && (
                <Disclosure title="失败条件" items={m.fail} open={open.includes(`fail:${m.id}`)} onToggle={() => toggle(`fail:${m.id}`)} />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
