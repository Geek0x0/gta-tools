import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";

const MARK = "__overlay";
const stack: number[] = [];
let nextId = 1;
let skipPops = 0;
let skippedEvent: Event | null = null;

// Registered first, so it sees our own history.back() pop before any overlay does
// (and still consumes it when no overlay is mounted any more).
if (typeof window !== "undefined") window.addEventListener("popstate", (event) => {
  if (skipPops > 0 && event !== skippedEvent) {
    skipPops--;
    skippedEvent = event;
  }
});

/** True when the current history entry was pushed by an open overlay. */
export function overlayOnTop(): boolean {
  return typeof window.history.state?.[MARK] === "number";
}

/**
 * While `open`, keeps one extra history entry (a copy of the current one, so
 * react-router's location.key is unchanged) so Back closes the overlay instead
 * of leaving the page. Closing any other way pops that entry again; if the
 * caller navigated meanwhile (use `overlayOnTop()` to replace instead of push)
 * nothing is popped. Only the topmost overlay reacts to Back.
 */
export function useBackClose(open: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const id = nextId++;
    let pushed = false;
    // Deferred so StrictMode's mount/unmount/mount never touches history.
    // Also waits for a pending history.back() of a just-closed overlay.
    let timer = 0;
    const tryPush = () => {
      if (skipPops > 0) {
        timer = window.setTimeout(tryPush, 10);
        return;
      }
      window.history.pushState({ ...window.history.state, [MARK]: id }, "");
      stack.push(id);
      pushed = true;
    };
    timer = window.setTimeout(tryPush, 0);
    const onPop = (event: Event) => {
      if (event === skippedEvent) return;
      if (!pushed || stack[stack.length - 1] !== id) return;
      pushed = false;
      stack.pop();
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", onPop);
      if (!pushed) return;
      stack.splice(stack.indexOf(id), 1);
      if (window.history.state?.[MARK] === id) {
        skipPops++;
        window.history.back();
      }
    };
  }, [open]);
}

/**
 * Root-level capture handler: an in-app link clicked while an overlay entry is on
 * top replaces that entry instead of pushing, so no duplicate page entry is left
 * behind. One central place instead of patching every Link.
 */
export function useReplaceOverlayLinks(): void {
  const navigate = useNavigate();
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!overlayOnTop()) return;
      const a = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self") || a.origin !== window.location.origin) return;
      event.preventDefault();
      navigate(a.pathname + a.search + a.hash, { replace: true });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [navigate]);
}
