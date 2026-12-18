import { useCallback } from "react";
import { useSearchParams } from "react-router";

export function useItemParam(): {
  item: string | null;
  setItem: (id: string, replace?: boolean) => void;
  clearItem: () => void;
} {
  const [params, setParams] = useSearchParams();
  const item = params.get("item");
  const setItem = useCallback(
    (id: string, replace = false) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("item", id);
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );
  const clearItem = useCallback(() => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("item");
        return next;
      },
      { replace: true },
    );
  }, [setParams]);
  return { item, setItem, clearItem };
}
