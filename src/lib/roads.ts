import { RiskLevel } from "./types";
import { createLogger } from "./logger";

const log = createLogger("roads");

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const QUERY_TIMEOUT = 15000;
const QUERY_RADIUS_MILES = 0.35;
const METERS_PER_MILE = 1609.34;

export const ROADS_CONFIG = {
  id: "major-roads",
  name: "Major Road Proximity",
  category: "proximity" as const,
  color: "#64748b",
};

const HIGHWAY_TYPES = [
  "motorway",
  "motorway_link",
  "trunk",
  "trunk_link",
  "primary",
  "secondary",
];

type HighwayType = (typeof HIGHWAY_TYPES)[number];

const FREEWAY_TYPES = new Set(["motorway", "motorway_link", "trunk", "trunk_link"]);
const ARTERIAL_TYPES = new Set(["primary"]);
const COLLECTOR_TYPES = new Set(["secondary"]);

export function buildOverpassQuery(lat: number, lon: number, radiusMiles: number): string {
  const radiusMeters = Math.round(radiusMiles * METERS_PER_MILE);
  const wayQueries = HIGHWAY_TYPES
    .map((t) => `way["highway"="${t}"](around:${radiusMeters},${lat},${lon})`)
    .join(";");
  return `[out:json][timeout:10];(${wayQueries};);out body;>;out skel qt;`;
}

interface OverpassElement {
  type: "node" | "way";
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements: OverpassElement[];
}

export function overpassToGeoJSON(data: OverpassResponse): GeoJSON.FeatureCollection {
  const nodes = new Map<number, [number, number]>();
  for (const el of data.elements) {
    if (el.type === "node" && el.lat !== undefined && el.lon !== undefined) {
      nodes.set(el.id, [el.lon, el.lat]);
    }
  }

  const features: GeoJSON.Feature[] = [];
  for (const el of data.elements) {
    if (el.type !== "way" || !el.nodes || !el.tags?.highway) continue;
    if (!HIGHWAY_TYPES.includes(el.tags.highway)) continue;

    const coords = el.nodes
      .map((nid) => nodes.get(nid))
      .filter((c): c is [number, number] => c !== undefined);

    if (coords.length < 2) continue;

    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: coords },
      properties: {
        highway: el.tags.highway,
        name: el.tags.name || el.tags.ref || "Unnamed road",
        ref: el.tags.ref || "",
      },
    });
  }

  return { type: "FeatureCollection", features };
}

export function classifyRoadProximity(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return { risk: "none", description: "No major roads nearby", detail: "" };
  }

  const roadNames = new Set<string>();
  let hasFreeway = false;
  let hasArterial = false;
  let hasCollector = false;

  for (const f of features) {
    const highway = f.properties?.highway as HighwayType;
    const name = f.properties?.name || f.properties?.ref || "Unnamed road";
    roadNames.add(name);

    if (FREEWAY_TYPES.has(highway)) hasFreeway = true;
    if (ARTERIAL_TYPES.has(highway)) hasArterial = true;
    if (COLLECTOR_TYPES.has(highway)) hasCollector = true;
  }

  const names = [...roadNames].slice(0, 5).join(", ");

  if (hasFreeway) {
    return {
      risk: "high",
      description: "Near highway/freeway",
      detail: `Roads: ${names}`,
    };
  }
  if (hasArterial) {
    return {
      risk: "moderate",
      description: "Near major arterial road",
      detail: `Roads: ${names}`,
    };
  }
  return {
    risk: "low",
    description: "Near collector road",
    detail: `Roads: ${names}`,
  };
}

export function splitByRoadClass(geojson: GeoJSON.FeatureCollection): {
  freeways: GeoJSON.FeatureCollection;
  arterials: GeoJSON.FeatureCollection;
} {
  const freeways: GeoJSON.Feature[] = [];
  const arterials: GeoJSON.Feature[] = [];

  for (const f of geojson.features) {
    const highway = f.properties?.highway as string;
    if (FREEWAY_TYPES.has(highway)) {
      freeways.push(f);
    } else if (ARTERIAL_TYPES.has(highway) || COLLECTOR_TYPES.has(highway)) {
      arterials.push(f);
    }
  }

  return {
    freeways: { type: "FeatureCollection", features: freeways },
    arterials: { type: "FeatureCollection", features: arterials },
  };
}

export async function queryMajorRoads(
  lat: number,
  lon: number
): Promise<{
  geojson: GeoJSON.FeatureCollection;
  risk: RiskLevel;
  description: string;
  detail: string;
}> {
  const query = buildOverpassQuery(lat, lon, QUERY_RADIUS_MILES);
  log.info("Querying Overpass API", { lat, lon });

  const response = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `data=${encodeURIComponent(query)}`,
    signal: AbortSignal.timeout(QUERY_TIMEOUT),
  });

  if (!response.ok) {
    throw new Error(`Overpass API returned ${response.status}`);
  }

  const data: OverpassResponse = await response.json();
  const geojson = overpassToGeoJSON(data);
  const { risk, description, detail } = classifyRoadProximity(geojson.features);

  log.info("Road query complete", { featureCount: geojson.features.length, risk });

  return { geojson, risk, description, detail };
}
