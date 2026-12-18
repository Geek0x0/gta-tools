export interface CatalogTabDataNeeds {
  places: boolean;
  stores: boolean;
}

export function catalogTabDataNeeds(tab: string): CatalogTabDataNeeds {
  if (tab === "clothing" || tab === "watches") return { places: true, stores: true };
  if (tab === "vehicles" || tab === "animals") return { places: true, stores: false };
  return { places: false, stores: false };
}
