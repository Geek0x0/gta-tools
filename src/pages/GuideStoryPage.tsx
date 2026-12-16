import { Link } from "react-router";
import { Icon } from "../components/icons";
import { PageHeader, SignHeading, Tabs } from "../components/ui";
import { loadStory, useAsync } from "../lib/data";
import { useNavState } from "../lib/navState";
import { showEn } from "../lib/places";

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
  const { data, error } = useAsync(loadStory);
  const [chapter, setChapter] = useNavState("chapter", 1);
  const [open, setOpen] = useNavState<string[]>("open", []);
  if (error) return <p className="empty">数据加载失败</p>;
  if (!data) return <p className="empty">加载中</p>;

  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const c = data.chapters.find((x) => x.n === chapter) ?? data.chapters[0];

  return (
    <div className="page">
      <Link to="/guide" className="back">
        返回攻略
      </Link>
      <PageHeader title="章节攻略" sub="标题、剧情概要和任务目标均为游戏内文本；目标按脚本顺序排列，可能与实际流程略有出入。" />
      <Tabs
        value={String(c.n)}
        onChange={(id) => setChapter(Number(id))}
        options={data.chapters.map((x) => ({ id: String(x.n), label: `第${x.n}章` }))}
      />
      <SignHeading sub={<span className="en">{c.en}</span>}>第 {c.n} 章</SignHeading>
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
