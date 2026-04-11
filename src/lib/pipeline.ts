import { TrackedHouse, PipelineStage } from "./types";

const STORAGE_KEY = "hazard-checker-pipeline";

export function getTrackedHouses(): TrackedHouse[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function save(houses: TrackedHouse[]): TrackedHouse[] {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(houses));
  return houses;
}

export function addTrackedHouse(
  address: string,
  lat: number,
  lon: number
): TrackedHouse[] {
  const houses = getTrackedHouses();
  const existing = houses.find((h) => h.address === address);

  if (existing) {
    existing.archived = false;
    existing.lat = lat;
    existing.lon = lon;
    existing.updatedAt = Date.now();
    return save(houses);
  }

  const house: TrackedHouse = {
    id: crypto.randomUUID(),
    address,
    lat,
    lon,
    stage: "todo",
    archived: false,
    addedAt: Date.now(),
    updatedAt: Date.now(),
  };
  return save([house, ...houses]);
}

export function updateStage(
  id: string,
  stage: PipelineStage
): TrackedHouse[] {
  const houses = getTrackedHouses();
  const house = houses.find((h) => h.id === id);
  if (house) {
    house.stage = stage;
    house.updatedAt = Date.now();
  }
  return save(houses);
}

export function archiveHouse(id: string): TrackedHouse[] {
  const houses = getTrackedHouses();
  const house = houses.find((h) => h.id === id);
  if (house) {
    house.archived = true;
    house.updatedAt = Date.now();
  }
  return save(houses);
}

export function unarchiveHouse(id: string): TrackedHouse[] {
  const houses = getTrackedHouses();
  const house = houses.find((h) => h.id === id);
  if (house) {
    house.archived = false;
    house.updatedAt = Date.now();
  }
  return save(houses);
}

export function removeHouse(id: string): TrackedHouse[] {
  const houses = getTrackedHouses().filter((h) => h.id !== id);
  return save(houses);
}
