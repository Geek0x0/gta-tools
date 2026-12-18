import { ErrorState, LoadingState } from "../components/AsyncState";
import { HubList, HubRow, PageHeader } from "../components/ui";
import { loadCheats, loadGangs, loadPlaces, loadStory, loadVehicles, useAsync } from "../lib/data";
import { ROBBERY_EXCLUDED } from "../lib/guide";

export function GuidePage() {
  const gangsState = useAsync(loadGangs);
  const placesState = useAsync(loadPlaces);
  const cheatsState = useAsync(loadCheats);
  const storyState = useAsync(loadStory);
  const vehiclesState = useAsync(loadVehicles);
  const loaders = [
    ["gangs", gangsState],
    ["places", placesState],
    ["cheats", cheatsState],
    ["story", storyState],
    ["vehicles", vehiclesState],
  ] as const;
  const failed = loaders.filter(([, state]) => state.error);
  const loading = loaders.some(([, state]) => state.loading);
  const gangs = gangsState.data;
  const places = placesState.data;
  const cheats = cheatsState.data;
  const story = storyState.data;
  const robberyCats = new Set(
    places?.groups
      .find((g) => g.id === "robberies")
      ?.categories.filter((c) => !ROBBERY_EXCLUDED.includes(c.id))
      .map((c) => c.id),
  );
  const robberyCount = places?.points.filter((p) => robberyCats.has(p.c)).length;
  const count = (n: number | undefined) => (n === undefined ? "" : String(n));
  const rows = [
    {
      to: "/guide/story",
      title: "章节攻略",
      sub: "各章任务、剧情概要、必做与注意事项",
      n: story?.chapters.reduce((s, c) => s + c.missions.length, 0),
    },
    {
      to: "/guide/gangs",
      title: "帮派据点",
      sub: "各帮派的行动与关键贵重物品",
      n: gangs?.gangs.reduce((s, g) => s + g.ops.length, 0),
    },
    {
      to: "/guide/robberies",
      title: "抢劫点位",
      sub: "银行、商店、珠宝店等",
      n: robberyCount,
    },
    {
      to: "/guide/codes",
      title: "保险箱与门禁",
      sub: "密码门与保险箱密码",
      n: places?.points.filter((p) => p.c === "keypad_doors" || p.c === "native_keypad_safes").length,
    },
    {
      to: "/guide/weapons",
      title: "武器获取攻略",
      sub: "192 把武器的价格、解锁与位置",
      n: 192,
    },
    { to: "/guide/cheats", title: "作弊码", sub: "手机输入的方向键序列", n: cheats?.cheats.length },
    {
      to: "/guide/vehicles",
      title: "车辆获取指南",
      sub: "594 辆车 · 获取方式与位置",
      n: vehiclesState.data?.vehicles.length,
    },
  ];
  return (
    <div className="page hub">
      <PageHeader title="攻略" sub="帮派、抢劫、密码与作弊码" />
      {loading && <LoadingState />}
      {failed.map(([name, state]) => (
        <ErrorState key={name} onRetry={state.retry} />
      ))}
      <HubList>
        {rows.map((r, i) => (
          <HubRow key={r.to} to={r.to} index={i} title={r.title} sub={r.sub} value={count(r.n)} />
        ))}
      </HubList>
    </div>
  );
}
