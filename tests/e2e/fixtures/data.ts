import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { PlacesData } from "../../../src/data/types";
import type { VehiclesData } from "../../../src/data/types";

export function readPlaces(): PlacesData {
  return JSON.parse(readFileSync(resolve(process.cwd(), "public/data/places.json"), "utf8")) as PlacesData;
}

export function firstVehicleId(): string {
  const vehicles = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/vehicles.json"), "utf8")) as VehiclesData;
  const vehicle = vehicles.vehicles[0];
  if (!vehicle) throw new Error("No vehicle found in vehicles.json");
  return vehicle.id;
}

export function firstTrackablePoint(): { k: string; n: string } {
  const places = readPlaces();
  const trackableIds = new Set(places.groups.flatMap((group) =>
    group.categories.filter((category) => category.track).map((category) => category.id),
  ));
  const point = places.points.find((candidate) => candidate.tr !== false && trackableIds.has(candidate.c));
  if (!point) throw new Error("No trackable point found in places.json");
  return { k: point.k, n: point.n };
}
