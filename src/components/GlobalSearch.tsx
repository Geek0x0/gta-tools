import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from "react";
import { useNavigate } from "react-router";
import { loadSearchIndex, useAsync } from "../lib/data";
import { decodeSearchIndex, normalizeSearchText, searchEntries } from "../lib/search";
import { ErrorState, LoadingState } from "./AsyncState";
import { Icon } from "./icons";

const QUICK_LINKS: { label: string; route: string }[] = [
  { label: "地图", route: "/map" },
  { label: "收集", route: "/collect" },
  { label: "图鉴", route: "/catalog" },
  { label: "攻略", route: "/guide" },
  { label: "作弊码", route: "/guide/cheats" },
];

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const optionId = (index: number) => `global-search-option-${index}`;

export function GlobalSearch() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [active, setActive] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  const { data, error, loading, retry } = useAsync(open ? loadSearchIndex : null);
  const entries = useMemo(() => (data ? decodeSearchIndex(data) : []), [data]);
  const hits = useMemo(() => searchEntries(entries, debounced), [entries, debounced]);
  const hasQuery = normalizeSearchText(debounced) !== "";

  useEffect(() => {
    if (!query) {
      setDebounced("");
      return;
    }
    const timer = setTimeout(() => setDebounced(query), 120);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setActive(0);
  }, [debounced]);

  useEffect(() => {
    if (!open) return;
    const saved = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    restoreRef.current = saved && saved !== document.body ? saved : triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      const target = restoreRef.current;
      if (target && target.isConnected && typeof target.focus === "function") target.focus();
      restoreRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!hasQuery || active >= hits.length) return;
    const element = document.getElementById(optionId(active));
    if (element && typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ block: "nearest" });
    }
  }, [active, hasQuery, hits.length]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setDebounced("");
    setActive(0);
  }, []);

  const go = useCallback(
    (route: string) => {
      navigate(route);
      close();
    },
    [close, navigate],
  );

  const move = useCallback(
    (delta: number) => {
      setActive((current) => {
        if (hits.length === 0) return 0;
        return (current + delta + hits.length) % hits.length;
      });
    },
    [hits.length],
  );

  const selectActive = useCallback(() => {
    const hit = hits[active] ?? hits[0];
    if (hit) go(hit.entry.route);
  }, [active, go, hits]);

  const trapTab = useCallback((event: KeyboardEvent) => {
    const panel = panelRef.current;
    if (!panel) return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const inside = current ? panel.contains(current) : false;
    if (event.shiftKey) {
      if (!inside || current === first) {
        event.preventDefault();
        last.focus();
      }
    } else if (!inside || current === last) {
      event.preventDefault();
      first.focus();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const modified = event.ctrlKey || event.metaKey;
      if (modified && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
        return;
      }
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      const target = event.target as HTMLElement | null;
      const editable =
        !!target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (editable) return;
      if (event.key === "Tab") {
        trapTab(event);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        move(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        move(-1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        selectActive();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close, move, open, selectActive, trapTab]);

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      selectActive();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      trapTab(event.nativeEvent);
    }
  };

  const onOverlayMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) close();
  };

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") trapTab(event.nativeEvent);
  };

  const quickLinks = (
    <div className="search-quick">
      <div className="search-section-label">快速入口</div>
      <div className="search-quick-links">
        {QUICK_LINKS.map((link) => (
          <button
            key={link.route}
            type="button"
            className="search-quick-link"
            onClick={() => go(link.route)}
          >
            {link.label}
          </button>
        ))}
      </div>
    </div>
  );

  const activeId = hasQuery && hits.length > 0 ? optionId(active) : undefined;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="search-trigger"
        aria-label="全局搜索"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
      >
        <Icon name="search" size={22} />
        <span>搜索</span>
        <kbd className="search-trigger-key">Ctrl K</kbd>
      </button>
      {open && (
        <div className="search-overlay" role="presentation" onMouseDown={onOverlayMouseDown}>
          <div
            ref={panelRef}
            className="search-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="global-search-title"
            onKeyDown={onPanelKeyDown}
          >
            <h2 id="global-search-title" className="visually-hidden">
              全局搜索
            </h2>
            <div className="search-bar">
              <Icon name="search" size={20} />
              <input
                ref={inputRef}
                className="search-input"
                type="search"
                role="combobox"
                aria-expanded="true"
                aria-controls="global-search-results"
                aria-autocomplete="list"
                aria-activedescendant={activeId}
                aria-label="搜索条目"
                placeholder="搜索地点、车辆、武器、作弊码…"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onInputKeyDown}
              />
              <button type="button" className="search-close" aria-label="关闭搜索" onClick={close}>
                <Icon name="close" size={20} />
              </button>
            </div>
            <div className="search-body">
              {loading ? (
                <LoadingState label="加载搜索索引" />
              ) : error ? (
                <>
                  <ErrorState onRetry={retry} />
                  {quickLinks}
                </>
              ) : hasQuery ? (
                <>
                  <div className="search-count" aria-live="polite">
                    找到 {hits.length} 条结果
                  </div>
                  {hits.length > 0 ? (
                    <div className="search-results" role="listbox" id="global-search-results">
                      {hits.map((hit, index) => (
                        <div
                          key={`${hit.entry.route}-${index}`}
                          id={optionId(index)}
                          className="search-option"
                          role="option"
                          aria-selected={index === active}
                          onClick={() => go(hit.entry.route)}
                          onMouseEnter={() => setActive(index)}
                        >
                          <span className="search-option-name">{hit.entry.name}</span>
                          {hit.entry.en ? <span className="search-option-en">{hit.entry.en}</span> : null}
                          <span className="search-option-group">{hit.entry.group}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="search-empty">
                      <p>没有找到相关条目</p>
                      <p className="muted">试试搜索名称、英文名或分类</p>
                    </div>
                  )}
                </>
              ) : (
                quickLinks
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
