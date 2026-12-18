import { useState } from "react";
import type { PlacePoint } from "../data/types";
import { useProgress } from "../lib/store";
import { codesForPoint } from "../lib/placeCodes";
import { SAFES_CATEGORY } from "../lib/guide";
import { showEn } from "../lib/places";
import { parseSafe } from "../lib/safe";
import { Icon } from "./icons";
import { CloseButton, Code } from "./ui";

export function PointCard({ point, meta, onClose, onToggleFound }: {
  point: PlacePoint;
  meta: { zh: string; track: boolean; color: string } | undefined;
  onClose: () => void;
  onToggleFound: () => void;
}) {
  const { found } = useProgress();
  const [copied, setCopied] = useState(false);
  const generic = point.n === meta?.zh;
  const trackable = point.tr ?? meta?.track;
  const isFound = found.includes(point.k);
  const codes = codesForPoint(point);
  const safe = point.c === SAFES_CATEGORY && point.d ? parseSafe(point.d) : null;

  function copy(): void {
    navigator.clipboard?.writeText(codes.join(" / ")).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      },
      () => undefined,
    );
  }

  return (
    <div className="point-card enter" role="dialog" aria-label={point.n}>
      <div className="sheet-handle" aria-hidden="true" />
      <CloseButton onClick={onClose} />
      <div className="pc-scroll">
        <div className="pc-top">
          <span className="pc-tag"><i className="swatch" style={{ background: meta?.color }} />{meta?.zh}</span>
          {point.a && <span className="muted pc-district">{point.a}</span>}
        </div>
        <h3 className="pc-title">{generic ? (point.a ?? point.n) : point.n}</h3>
        {showEn(point.n, point.e, meta?.zh) && <div className="en">{point.e}</div>}
        <div className="pc-body">
          {safe ? (
            <>
              {safe.status === "candidates" && <p className="muted fine">{safe.label}</p>}
              {codes.length > 0 ? <div className="code-list">{codes.map((c) => <Code key={c}>{c}</Code>)}</div> : <span className="status-tag">{safe.label}</span>}
              <p className="muted fine">{point.d}</p>
            </>
          ) : point.d && <p className="desc">{point.d}</p>}
          {point.h && <p className="desc"><span className="muted">提示：</span>{point.h}</p>}
          {point.cl?.map((c) => <p key={c} className="desc"><span className="muted">挑战：</span>{c}</p>)}
          {!safe && point.code && <Code>{point.code}</Code>}
          {point.p && <a href={point.p} target="_blank" rel="noreferrer">查看截图</a>}
        </div>
      </div>
      {(codes.length > 0 || trackable) && <div className="pc-actions">
        {codes.length > 0 && <button className="btn" onClick={copy}>{copied ? "已复制" : "复制密码"}</button>}
        {trackable && <button className={`btn ${isFound ? "found-btn" : "primary"}`} aria-pressed={isFound} onClick={onToggleFound}>
          {isFound ? <><Icon name="check" size={18} /> 已找到</> : "标记为已找到"}
        </button>}
      </div>}
    </div>
  );
}
