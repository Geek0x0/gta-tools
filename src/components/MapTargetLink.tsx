import { Link } from "react-router";
import { Icon } from "./icons";
import { mapTargetHref } from "../lib/catalogMap";
import type { MapTarget } from "../lib/catalogMap";

export function MapTargetLink({
  target,
  label,
  iconOnly,
}: {
  target: MapTarget | null;
  label?: string;
  iconOnly?: boolean;
}) {
  if (!target) return null;
  const text =
    label ??
    (target.kind === "point"
      ? "地图定位"
      : target.kind === "points"
        ? `查看 ${target.keys.length} 个点位`
        : "查看地图集合");
  const to = mapTargetHref(target);
  if (iconOnly) {
    return (
      <Link to={to} className="row-pin" aria-label={text} title={text}>
        <Icon name="pin" size={20} />
      </Link>
    );
  }
  return (
    <Link to={to} className="btn wide map-link">
      <Icon name="pin" size={18} />
      {text}
    </Link>
  );
}
