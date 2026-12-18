import type { WeaponAcquisition } from "../data/types";
import { ACQ_KIND_LABELS, formatWeaponPrice, formatWeaponSource } from "../lib/weaponAcq";

export function WeaponAcqBlock({ acq }: { acq?: WeaponAcquisition }) {
  if (!acq) return null;
  const source = formatWeaponSource(acq.sources);
  return (
    <section className="acq-block">
      <h3 className="acq-heading">获取方式</h3>
      <div className="tags">
        <span className="badge">{ACQ_KIND_LABELS[acq.kind]}</span>
        {acq.missable === true && <span className="badge warn">可错过</span>}
        {acq.confidence === "single" && <span className="badge">单一来源</span>}
      </div>
      <dl className="acq-facts">
        <dt>售价</dt>
        <dd>
          <span className={`acq-price${acq.price === null ? " muted" : " num"}`}>{formatWeaponPrice(acq.price)}</span>
          {acq.priceNote && <span className="muted fine">（{acq.priceNote}）</span>}
        </dd>
        <dt>解锁</dt>
        <dd>{acq.unlock}</dd>
        <dt>位置</dt>
        <dd>{acq.whereZh}</dd>
      </dl>
      {source.href ? (
        <a className="text-link" href={source.href} target="_blank" rel="noreferrer">
          {source.label}
        </a>
      ) : source.label ? (
        <span className="muted fine">{source.label}</span>
      ) : null}
    </section>
  );
}