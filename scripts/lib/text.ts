export function joaat(s: string): string {
  let h = 0;
  for (const b of new TextEncoder().encode(s.toLowerCase())) {
    h = (h + b) >>> 0;
    h = (h + (h << 10)) >>> 0;
    h = (h ^ (h >>> 6)) >>> 0;
  }
  h = (h + (h << 3)) >>> 0;
  h = (h ^ (h >>> 11)) >>> 0;
  h = (h + (h << 15)) >>> 0;
  return h.toString(16).padStart(8, "0");
}

export interface TextDict {
  enToZh(s: string | null | undefined): string | null;
  zhByLabel(label: string | null | undefined): string | null;
  zhByHash(hash: string): string | null;
}

export function buildTextDict(
  enRows: Iterable<[labelHash: string, text: string]>,
  zhRows: Iterable<[labelHash: string, text: string]>,
): TextDict {
  const enTexts = new Map<string, Set<string>>();
  for (const [hash, text] of enRows) {
    const t = text.trim();
    if (!t) continue;
    const set = enTexts.get(t);
    if (set) set.add(hash);
    else enTexts.set(t, new Set([hash]));
  }
  const zhTexts = new Map<string, Set<string>>();
  for (const [hash, text] of zhRows) {
    const t = text.trim();
    if (!t) continue;
    const set = zhTexts.get(hash);
    if (set) set.add(t);
    else zhTexts.set(hash, new Set([t]));
  }

  const zhByHash = (hash: string): string | null => {
    const found = zhTexts.get(hash);
    return found?.size === 1 ? [...found][0] : null;
  };

  return {
    zhByHash,
    enToZh(s) {
      const key = (s || "").trim();
      const found = new Set<string>();
      for (const hash of enTexts.get(key) ?? []) for (const t of zhTexts.get(hash) ?? []) found.add(t);
      if (found.size > 1) found.delete(key);
      return found.size === 1 ? [...found][0] : null;
    },
    zhByLabel(label) {
      if (!label) return null;
      return zhByHash(joaat(label));
    },
  };
}
