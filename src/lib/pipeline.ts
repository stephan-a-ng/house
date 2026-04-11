import { TrackedHouse, PipelineStage, HazardResult } from "./types";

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

export function computePinColor(
  hazards: HazardResult[]
): "red" | "yellow" | "green" {
  const isRed = hazards.some((h) => {
    if (h.id === "faults") return h.risk === "very-high";
    if (h.id === "fire-fhsz")
      return ["moderate", "high", "very-high"].includes(h.risk);
    if (h.id === "landslide-zones") return h.risk === "high";
    if (h.id === "landslide") return h.risk === "very-high";
    if (h.category === "flood") return ["high", "very-high"].includes(h.risk);
    return false;
  });
  if (isRed) return "red";

  const isYellow = hazards.some((h) => {
    if (h.id === "faults") return h.risk === "high";
    if (h.id === "landslide") return h.risk === "high";
    if (h.category === "flood") return h.risk === "moderate";
    return false;
  });
  if (isYellow) return "yellow";

  return "green";
}

export function updateHazardData(
  id: string,
  hazardResults: HazardResult[],
  pinColor: "red" | "yellow" | "green"
): TrackedHouse[] {
  const houses = getTrackedHouses();
  const house = houses.find((h) => h.id === id);
  if (house) {
    // Strip geojson before storing — geometry data is too large for localStorage.
    // Geojson is re-fetched from the server (cached) when map layers are needed.
    house.hazardResults = hazardResults.map((r) => ({ ...r, geojson: null }));
    house.pinColor = pinColor;
    house.updatedAt = Date.now();
  }
  return save(houses);
}
