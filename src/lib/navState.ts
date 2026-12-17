import { useCallback, useState } from "react";
import { useLocation } from "react-router";

export function navStateKey(locationKey: string, name: string): string {
  return `${locationKey}:${name}`;
}

/** Reading the property itself throws when the browser blocks site storage. */
export function getSessionStorage(): Storage | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

export function readNavState<T>(storage: Pick<Storage, "getItem"> | null, key: string, initial: T): T {
  try {
    const raw = storage?.getItem(key) ?? null;
    return raw === null ? initial : (JSON.parse(raw) as T);
  } catch {
    return initial;
  }
}

export function writeNavState(storage: Pick<Storage, "setItem"> | null, key: string, value: unknown): void {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable or full: the state simply is not restored
  }
}

export function useNavState<T>(name: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const location = useLocation();
  const key = navStateKey(`${location.key}:${location.pathname}`, name);
  const [value, setValue] = useState<T>(() => readNavState(getSessionStorage(), key, initial));
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        writeNavState(getSessionStorage(), key, v);
        return v;
      });
    },
    [key],
  );
  return [value, set];
}
