import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";
import { getSessionStorage, readNavState, writeNavState } from "./navState";

export type ScrollIntent = "restore" | "reset" | "keep";

/** Only a pathname change moves the page; query-only (deep link) navigation keeps it. */
export function scrollIntent(
  previousPathname: string,
  nextPathname: string,
  type: "POP" | "PUSH" | "REPLACE",
): ScrollIntent {
  if (previousPathname === nextPathname) return "keep";
  return type === "POP" ? "restore" : "reset";
}

export function useScrollRestore(ref: React.RefObject<HTMLElement | null>): void {
  const location = useLocation();
  const type = useNavigationType();
  const key = `scroll:${location.key}:${location.pathname}`;
  const previousPath = useRef(location.pathname);
  // StrictMode replays an effect for the same location; reuse the intent instead of
  // recomputing it from an already updated previous path.
  const handledKey = useRef<string | null>(null);
  const handledIntent = useRef<ScrollIntent>("keep");

  useEffect(() => {
    const intent =
      handledKey.current === key ? handledIntent.current : scrollIntent(previousPath.current, location.pathname, type);
    handledKey.current = key;
    handledIntent.current = intent;
    previousPath.current = location.pathname;

    const el = ref.current;
    if (!el) return;
    let frame = 0;
    let timer = 0;
    let last = intent === "restore" ? readNavState(getSessionStorage(), key, 0) : intent === "reset" ? 0 : el.scrollTop;
    if (intent === "restore") {
      const target = last;
      const started = performance.now();
      const attempt = () => {
        el.scrollTop = target;
        if (Math.abs(el.scrollTop - target) > 1 && performance.now() - started < 1000) frame = requestAnimationFrame(attempt);
      };
      frame = requestAnimationFrame(attempt);
    } else if (intent === "reset") {
      el.scrollTop = 0;
    }
    const onScroll = () => {
      last = el.scrollTop;
      if (timer) return;
      timer = window.setTimeout(() => {
        timer = 0;
        writeNavState(getSessionStorage(), key, last);
      }, 100);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      writeNavState(getSessionStorage(), key, last);
      el.removeEventListener("scroll", onScroll);
    };
  }, [key, location.pathname, type, ref]);
}
