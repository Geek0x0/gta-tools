import { ErrorState, LoadingState } from "../components/AsyncState";
import { HubHero, HubList, HubRow, PageHeader } from "../components/ui";
import {
  loadAnimals,
  loadCatalog,
  loadProgressIndex,
  loadStores,
  loadVehicles,
  loadWeapons,
  useAsync,
} from "../lib/data";
import { summarizeProgress } from "../lib/progress";
import { useProgress } from "../lib/store";

export function CatalogHubPage() {
  const { owned } = useProgress();
  const indexState = useAsync(loadProgressIndex);
  const catalogState = useAsync(loadCatalog);
  const vehiclesState = useAsync(loadVehicles);
  const weaponsState = useAsync(loadWeapons);
  const animalsState = useAsync(loadAnimals);
  const storesState = useAsync(loadStores);
  const loaders = [
    ["progress-index", indexState],
    ["catalog", catalogState],
    ["vehicles", vehiclesState],
    ["weapons", weaponsState],
    ["animals", animalsState],
    ["stores", storesState],
  ] as const;
  const failed = loaders.filter(([, state]) => state.error);
  const loading = loaders.some(([, state]) => state.loading);
  const index = indexState.data;
  const catalog = catalogState.data;
  const vehicles = vehiclesState.data;
  const weapons = weaponsState.data;
  const animals = animalsState.data;
  const stores = storesState.data;
  const summary = index ? summarizeProgress([], owned, index) : null;
  const rows: [string, string, string, number | undefined][] = [
    ["clothing", "服饰", "上装、下装、鞋类与配饰", catalog?.clothing.length],
    ["watches", "手表", "各品牌腕表", catalog?.clothing.filter((c) => c.sub === "watches").length],
    ["barber", "发型妆容", "发型、胡须、妆容与美甲", catalog?.barber.length],
    ["tattoos", "纹身", "按身体部位浏览", catalog?.tattoos.length],
    ["vehicles", "载具", "收录类型、特别版与获取方式", vehicles?.vehicles.length],
    ["weapons", "武器", "含评级与说明，另有装备", weapons?.weapons.length],
    ["animals", "动物", "狩猎、钓鱼与其他", animals?.animals.length],
    ["stores", "服装店", "各店货架类别与位置", stores?.stores.length],
  ];
  return (
    <div className="page hub">
      <PageHeader title="图鉴" sub="服饰、载具、武器与更多" />
      {loading && <LoadingState />}
      {failed.map(([name, state]) => (
        <ErrorState key={name} onRetry={state.retry} />
      ))}
      <HubHero
        value={
          <>
            {summary ? summary.owned : owned.length}
            {summary && <span className="hero-total">/{summary.ownedTotal}</span>}
          </>
        }
        caption="已拥有"
        progress={summary ? { value: summary.owned, total: summary.ownedTotal } : undefined}
      />
      <HubList>
        {rows.map(([id, title, sub, n], i) => (
          <HubRow key={id} to={`/catalog/${id}`} index={i} title={title} sub={sub} value={n ?? ""} />
        ))}
      </HubList>
    </div>
  );
}
