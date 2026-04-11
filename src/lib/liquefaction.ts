import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import {
  classifyLiquefaction,
  LIQUEFACTION_CONFIG,
  LIQ_TO_RISK,
  LIQUEFACTION_COLOR_BY_RISK,
} from "./hazard-sources";
import { HazardResult } from "./types";

let cachedGeoJSON: GeoJSON.FeatureCollection | null = null;
let colorsStamped = false;

function stampColors(fc: GeoJSON.FeatureCollection): void {
  if (colorsStamped) return;
  for (const f of fc.features) {
    const liq = String(f.properties?.LIQ ?? "");
    const risk = LIQ_TO_RISK[liq] ?? "high";
    f.properties = f.properties ?? {};
    f.properties._color = LIQUEFACTION_COLOR_BY_RISK[risk] ?? LIQUEFACTION_CONFIG.color;
  }
  colorsStamped = true;
}

export async function loadLiquefactionZones(): Promise<GeoJSON.FeatureCollection> {
  if (cachedGeoJSON) return cachedGeoJSON;
  const res = await fetch("/data/liquefaction-zones.geojson");
  if (!res.ok) throw new Error(`Failed to load liquefaction zones: ${res.status}`);
  cachedGeoJSON = await res.json();
  stampColors(cachedGeoJSON!);
  return cachedGeoJSON!;
}

const RISK_ORDER = ["none", "low", "moderate", "high", "very-high"];

export function assessLiquefactionRisk(
  fc: GeoJSON.FeatureCollection,
  lon: number,
  lat: number
): HazardResult {
  const point: GeoJSON.Feature<GeoJSON.Point> = {
    type: "Feature",
    properties: {},
    geometry: { type: "Point", coordinates: [lon, lat] },
  };

  const hits = fc.features.filter((f) => {
    if (!f.geometry) return false;
    if (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon") {
      return booleanPointInPolygon(point, f as GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>);
    }
    return false;
  });

  const { risk, description, detail } = classifyLiquefaction(hits);

  // Pick the color for the highest-severity hit zone
  let color = LIQUEFACTION_CONFIG.color;
  if (hits.length > 0) {
    let maxIdx = -1;
    for (const h of hits) {
      const liq = String(h.properties?.LIQ ?? "");
      const r = LIQ_TO_RISK[liq] ?? "high";
      const idx = RISK_ORDER.indexOf(r);
      if (idx > maxIdx) {
        maxIdx = idx;
        color = LIQUEFACTION_COLOR_BY_RISK[r] ?? LIQUEFACTION_CONFIG.color;
      }
    }
  }

  return {
    id: LIQUEFACTION_CONFIG.id,
    name: LIQUEFACTION_CONFIG.name,
    category: LIQUEFACTION_CONFIG.category,
    risk,
    description,
    detail,
    color,
    geojson: fc,
  };
}
