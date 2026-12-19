import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { priceRange } from "../lib/format";
import { useNavState } from "../lib/navState";
import { useBackClose } from "../lib/useBackClose";
import { Icon } from "./icons";

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function PageHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <div className="rule" />
      {sub && <p className="sub">{sub}</p>}
    </header>
  );
}

export function Progress({ value, total, edge }: { value: number; total: number; edge?: boolean }) {
  return (
    <div className={edge ? "progress progress-edge" : "progress"}>
      <i style={{ width: total ? `${Math.min(100, (value / total) * 100)}%` : 0 }} />
    </div>
  );
}

export function HubHero({
  value,
  caption,
  progress,
}: {
  value: ReactNode;
  caption: string;
  progress?: { value: number; total: number };
}) {
  return (
    <div className="hub-hero">
      <div className="hub-hero-value num">{value}</div>
      <div className="hub-hero-caption">{caption}</div>
      {progress && <Progress {...progress} />}
    </div>
  );
}

export function HubRow({
  to,
  index,
  title,
  sub,
  value,
  progress,
}: {
  to: string;
  index: number;
  title: string;
  sub?: string;
  value: ReactNode;
  progress?: { value: number; total: number };
}) {
  const done = !!progress && progress.total > 0 && progress.value >= progress.total;
  sub ??= done ? "已完成" : undefined;
  return (
    <Link to={to} className={done ? "hub-row done" : "hub-row"} style={{ "--i": index } as CSSProperties}>
      <span className="hub-index num">{String(index + 1).padStart(2, "0")}</span>
      <span className="hub-main">
        <span className="hub-title">{title}</span>
        {sub && <span className="hub-sub">{sub}</span>}
      </span>
      <span className="hub-side">
        <span className="hub-value num">{value}</span>
      </span>
      {progress && <Progress {...progress} edge />}
    </Link>
  );
}

export function HubList({ children }: { children: ReactNode }) {
  return <div className="hub-list">{children}</div>;
}

export function ScrollRow({ className, children, role }: { className: string; children: ReactNode; role?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ left: false, right: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setFade({ left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [children]);
  useEffect(() => {
    const el = ref.current;
    const on = el?.querySelector<HTMLElement>(".on, [aria-selected='true']");
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollLeft = on.offsetLeft - el.clientWidth / 2 + on.offsetWidth / 2;
  }, []);
  return (
    <div
      ref={ref}
      role={role}
      className={`${className} scroll-row`}
      data-fade={`${fade.left ? "l" : ""}${fade.right ? "r" : ""}`}
    >
      {children}
    </div>
  );
}

export interface ChipOption<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon?: ReactNode;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ChipOption<T>[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <ScrollRow className="tabs" role="tablist">
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          className={`tab${value === o.id ? " on" : ""}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </ScrollRow>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
  wrap,
}: {
  options: ChipOption<T>[];
  value: T;
  onChange: (id: T) => void;
  wrap?: boolean;
}) {
  const Row = wrap ? "div" : ScrollRow;
  return (
    <Row className={`chips${wrap ? " wrap" : ""}`}>
      {options.map((o) => (
        <button
          key={o.id}
          aria-pressed={value === o.id}
          className={`chip${value === o.id ? " on" : ""}`}
          onClick={() => onChange(o.id)}
        >
          {o.icon}
          {o.label}
          {o.count !== undefined && <span className="num chip-count">{o.count}</span>}
        </button>
      ))}
    </Row>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  children?: ReactNode;
}) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} aria-label={label} onChange={(e) => onChange(e.target.checked)} />
      <span className="box" aria-hidden="true" />
      {children && <span className="toggle-label">{children}</span>}
    </label>
  );
}

export function OwnedToggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return <Toggle checked={checked} onChange={onChange} label="已拥有" />;
}

export function Price({ values }: { values: (number | null)[] }) {
  if (values.every((v) => v == null)) return <span className="muted fine">无商店售价</span>;
  return <span className="price num">{priceRange(values)}</span>;
}

export function Code({ children }: { children: ReactNode }) {
  return <span className="code num">{children}</span>;
}

export function MapRowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="row row-link">
      <div className="grow">{children}</div>
      <Icon name="pin" size={20} className="row-pin" />
    </Link>
  );
}

export function Paged<T>({
  items,
  limit,
  onMore,
  className,
  children,
}: {
  items: T[];
  limit: number;
  onMore: () => void;
  className: string;
  children: (item: T) => ReactNode;
}) {
  return (
    <>
      <p className="count">
        共 <span className="num">{items.length}</span> 项
      </p>
      <div className={className}>{items.slice(0, limit).map(children)}</div>
      {items.length > limit && (
        <button className="btn wide" onClick={onMore}>
          加载更多
        </button>
      )}
    </>
  );
}

export function useLimit(resetKey: string, step = 60, minimum = 0): [number, () => void] {
  const [state, setState] = useNavState("limit", { key: resetKey, limit: step });
  const stored = state.key === resetKey ? state.limit : step;
  const floor = Number.isFinite(minimum) ? Math.max(0, minimum) : 0;
  const limit = Math.max(stored, floor);
  // A caller can widen the visible page past the stored size (for example to
  // reveal a deep-linked row). Persist that widened size so the next "load
  // more" click advances from the rows already on screen instead of from a
  // smaller stored value that would make the click look like a no-op.
  useEffect(() => {
    if (limit === stored) return;
    setState({ key: resetKey, limit });
  }, [limit, stored, resetKey, setState]);
  return [limit, () => setState({ key: resetKey, limit: limit + step })];
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="close-x" onClick={onClick} aria-label="关闭">
      <Icon name="close" size={20} />
    </button>
  );
}

export function SignHeading({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="sign-heading">
      <span className="plate">{children}</span>
      {sub && <span className="sign-sub">{sub}</span>}
      <span className="sign-rule" />
    </div>
  );
}

export function SignLabel({ children }: { children: ReactNode }) {
  return (
    <div className="sign-label">
      <span className="plate">{children}</span>
      <span className="sign-rule" />
    </div>
  );
}

export function Sheet({
  onClose,
  label,
  footer,
  close,
  backClose = true,
  children,
}: {
  onClose: () => void;
  label: string;
  /** Set false for sheets whose open state already lives in the URL. */
  backClose?: boolean;
  footer?: ReactNode;
  close?: ReactNode;
  children: ReactNode;
}) {
  useBackClose(backClose, onClose);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className={`sheet enter${footer ? " has-footer" : ""}`}
        role="dialog"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" aria-hidden="true" />
        {close}
        {footer ? <div className="sheet-scroll">{children}</div> : children}
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </div>
  );
}

export interface FilterGroup {
  id: string;
  label: string;
  options: { id: string; label: string; count?: number; icon?: ReactNode }[];
  value: string;
  onChange: (id: string) => void;
  sort?: boolean;
}

export interface FilterToggle {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

export interface FiltersProps {
  search: string;
  onSearch: (v: string) => void;
  groups: FilterGroup[];
  toggles?: FilterToggle[];
  resultCount: number;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "搜索中文或英文名称",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="search">
      <Icon name="search" size={20} className="search-icon" />
      <input
        className="input"
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function GroupChips({ g }: { g: FilterGroup }) {
  return (
    <Chips wrap value={g.value} onChange={g.onChange} options={g.options} />
  );
}

function FilterBody({ f }: { f: FiltersProps }) {
  return (
    <>
      {f.groups.map((g) => (
        <div key={g.id} className="filter-group">
          <div className="filter-label">{g.label}</div>
          <GroupChips g={g} />
        </div>
      ))}
      {f.toggles?.map((t) => (
        <Toggle key={t.id} checked={t.checked} onChange={t.onChange}>
          {t.label}
        </Toggle>
      ))}
    </>
  );
}

function activeTags(f: FiltersProps): { key: string; label: string; clear: () => void }[] {
  const tags = f.groups
    .filter((g) => !g.sort && g.value !== g.options[0].id)
    .map((g) => ({
      key: g.id,
      label: g.options.find((o) => o.id === g.value)?.label ?? g.value,
      clear: () => g.onChange(g.options[0].id),
    }));
  for (const t of f.toggles ?? []) if (t.checked) tags.push({ key: t.id, label: t.label, clear: () => t.onChange(false) });
  return tags;
}

export function TabLayout({
  filters,
  inline,
  detail,
  children,
}: {
  filters?: FiltersProps;
  inline?: { search: string; onSearch: (v: string) => void; chips?: ReactNode };
  detail?: { content: ReactNode | null; onClose: () => void; label: string; actions?: ReactNode };
  children: ReactNode;
}) {
  const wide = useMediaQuery("(min-width: 900px)");
  const huge = useMediaQuery("(min-width: 1100px)");
  const [sheet, setSheet] = useState(false);
  const tags = filters ? activeTags(filters) : [];
  const detailOpen = !!detail?.content;

  const clearAll = () => {
    if (!filters) return;
    for (const g of filters.groups) if (!g.sort) g.onChange(g.options[0].id);
    for (const t of filters.toggles ?? []) t.onChange(false);
  };

  return (
    <div className="tab-layout" data-side={!!filters && wide} data-detail={detailOpen && huge}>
      {filters && wide && (
        <aside className="side">
          <SearchInput value={filters.search} onChange={filters.onSearch} />
          <FilterBody f={filters} />
        </aside>
      )}
      <div className="results">
        {inline && (
          <div className="filter-bar inline">
            <SearchInput value={inline.search} onChange={inline.onSearch} />
            {inline.chips}
          </div>
        )}
        {filters && !wide && (
          <>
            <div className="filter-bar">
              <SearchInput value={filters.search} onChange={filters.onSearch} />
              <button className="btn icon-btn filter-open" onClick={() => setSheet(true)} aria-label="筛选">
                <Icon name="filter" size={20} />
                {tags.length > 0 && <span className="badge-count num">{tags.length}</span>}
              </button>
            </div>
            {tags.length > 0 && (
              <ScrollRow className="tag-row">
                {tags.map((t) => (
                  <button key={t.key} className="tag" onClick={t.clear}>
                    {t.label} <Icon name="close" size={14} />
                  </button>
                ))}
              </ScrollRow>
            )}
          </>
        )}
        {children}
      </div>
      {detail && detailOpen && huge && (
        <aside className={`detail enter${detail.actions ? " has-actions" : ""}`}>
          <CloseButton onClick={detail.onClose} />
          {detail.actions ? <div className="detail-scroll">{detail.content}</div> : detail.content}
          {detail.actions && <div className="detail-actions">{detail.actions}</div>}
        </aside>
      )}
      {detail && detailOpen && !huge && (
        <Sheet
          onClose={detail.onClose}
          backClose={false}
          label={detail.label}
          footer={detail.actions}
          close={<CloseButton onClick={detail.onClose} />}
        >
          {detail.content}
        </Sheet>
      )}
      {filters && !wide && sheet && (
        <Sheet onClose={() => setSheet(false)} label="筛选">
          <CloseButton onClick={() => setSheet(false)} />
          <div className="sheet-head">
            <strong>筛选</strong>
            <button className="text-btn" onClick={clearAll}>
              清除
            </button>
          </div>
          <FilterBody f={filters} />
          <button className="btn primary wide" onClick={() => setSheet(false)}>
            查看 {filters.resultCount} 项
          </button>
        </Sheet>
      )}
    </div>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6a3df0" />
          <stop offset=".38" stopColor="#ff4f8b" />
          <stop offset=".78" stopColor="#ff9e4a" />
          <stop offset="1" stopColor="#ffd166" />
        </linearGradient>
        <mask id="logo-m">
          <rect width="40" height="40" fill="#fff" />
          <path d="M8.4 11.5h4.4l1.7 8.3 1.7-8.3h4.4L16.9 25h-4.8z" />
          <path d="M22 11.5h4V25h-4z" />
          <path d="M24 11.2Q19.32 7.24 19.32 10.48 21.48 9.62 24 11.2zM24 11.2Q22.2 6.16 19.68 6.88 21.84 8.9 24 11.2zM24 11.2Q24.36 6.88 23.28 4.72 23.28 9.04 24 11.2zM24 11.2Q26.88 7.6 27.96 5.44 25.08 9.04 24 11.2zM24 11.2Q28.32 6.16 30.12 8.68 26.74 9.47 24 11.2zM24 11.2Q31.2 7.96 31.56 15.16 27.96 10.48 24 11.2z" />
          <rect y="26.6" width="40" height="1.3" />
          <rect y="29.8" width="40" height="1.7" />
          <rect y="33.4" width="40" height="2.1" />
        </mask>
      </defs>
      <path
        d="M20 1.5a13.5 13.5 0 0 1 13.5 13.5c0 9.3-9.9 17-13.5 23.5C16.4 32 6.5 24.3 6.5 15A13.5 13.5 0 0 1 20 1.5z"
        fill="url(#logo-g)"
        mask="url(#logo-m)"
      />
    </svg>
  );
}
