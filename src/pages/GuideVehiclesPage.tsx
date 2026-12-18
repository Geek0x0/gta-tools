import { useMemo } from "react";
import { Link } from "react-router";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { Chips, PageHeader, Progress, SearchInput, useLimit } from "../components/ui";
import { loadVehicles, useAsync } from "../lib/data";
import { vehicleTitle } from "../lib/vehicleCatalog";
import { useNavState } from "../lib/navState";
import {
  filterGuideVehicles,
  groupVehicles,
  vehicleGuideGroup,
  vehicleGuideText,
  type VehicleGuideGroupId,
} from "../lib/vehiclesGuide";

export function GuideVehiclesPage() {
  const { data, loading, error, retry } = useAsync(loadVehicles);
  const [query, setQuery] = useNavState("query", "");
  const [group, setGroup] = useNavState<"all" | VehicleGuideGroupId>("group", "all");
  const vehicles = data?.vehicles ?? [];
  const filtered = useMemo(() => filterGuideVehicles(vehicles, group, query), [vehicles, group, query]);
  const [limit, more] = useLimit(JSON.stringify([query, group]), 60);
  const shown = Math.min(limit, filtered.length);
  const groups = groupVehicles(vehicles);
  const options = [
    { id: "all" as const, label: `全部 ${vehicles.length}` },
    ...groups.map(({ id, label, vehicles: members }) => ({ id, label: `${label} ${members.length}` })),
  ];

  if (loading) return <LoadingState />;
  if (error) return <ErrorState onRetry={retry} />;
  if (!data) return <LoadingState />;

  return (
    <div className="page">
      <Link to="/guide" className="back">返回攻略</Link>
      <PageHeader title="车辆获取指南" sub={`${vehicles.length} 辆车 · 获取方式与位置`} />
      <div className="filter-bar inline">
        <SearchInput value={query} onChange={setQuery} placeholder="搜车名、获取方式或地点" />
        <Chips value={group} onChange={setGroup} options={options} />
      </div>
      <p className="count">显示 {shown} / {filtered.length}</p>
      <Progress value={shown} total={filtered.length} />
      {filtered.length === 0 ? (
        <p className="empty">没有符合条件的车辆{query.trim() ? `：${query.trim()}` : ""}</p>
      ) : (
        <div className="rows">
          {filtered.slice(0, limit).map((vehicle) => {
            const text = vehicleGuideText(vehicle);
            const category = groups.find((item) => item.id === vehicleGuideGroup(vehicle));
            const title = vehicleTitle(vehicle);
            return (
              <Link
                key={vehicle.id}
                className="row vehicle-guide-row"
                data-testid="vehicle-guide-row"
                to={`/catalog/vehicles?item=${vehicle.id}`}
              >
                <div className="grow vehicle-guide-content">
                  <div className="primary">
                    <strong>{title}</strong>
                    {vehicle.en && vehicle.en !== title && <span className="en"> {vehicle.en}</span>}
                  </div>
                  <div className="vehicle-guide-text">{text.primary}</div>
                  {text.secondary && <div className="muted vehicle-guide-loc">{text.secondary}</div>}
                </div>
                <span className="badge vehicle-guide-badge">{category?.label ?? "其他"}</span>
              </Link>
            );
          })}
        </div>
      )}
      {shown < filtered.length && <button className="btn wide" onClick={more}>加载更多</button>}
      <p className="muted fine">数据来自车辆图鉴现有字段，未补充未经核实的获取方式。获取方式未收录时显示“暂无获取说明”。</p>
    </div>
  );
}
