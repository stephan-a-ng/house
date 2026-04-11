import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { classifyLandslideZones, LANDSLIDE_ZONES_CONFIG } from "./hazard-sources";
import { HazardResult } from "./types";

let cachedGeoJSON: GeoJSON.FeatureCollection | null = null;

export async function loadLandslideZones(): Promise<GeoJSON.FeatureCollection> {
  if (cachedGeoJSON) return cachedGeoJSON;
  const res = await fetch("/data/landslide-zones.geojson");
  if (!res.ok) throw new Error(`Failed to load landslide zones: ${res.status}`);
  cachedGeoJSON = await res.json();
  return cachedGeoJSON!;
}

export function assessLandslideZoneRisk(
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

  const { risk, description, detail } = classifyLandslideZones(hits);

  return {
    id: LANDSLIDE_ZONES_CONFIG.id,
    name: LANDSLIDE_ZONES_CONFIG.name,
    category: LANDSLIDE_ZONES_CONFIG.category,
    risk,
    description,
    detail,
    color: LANDSLIDE_ZONES_CONFIG.color,
    geojson: fc,
  };
}
