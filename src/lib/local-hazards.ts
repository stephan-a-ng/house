import { readFileSync } from "fs";
import { join } from "path";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import pointToLineDistance from "@turf/point-to-line-distance";
import { HazardResult, RiskLevel } from "./types";
import {
  classifyFaults,
  classifyFireSeverity,
  classifyFlood,
  LIQUEFACTION_COLOR_BY_RISK,
  LIQUEFACTION_CONFIG,
  LIQ_TO_RISK,
  classifyLiquefaction,
  classifyLandslideZones,
  LANDSLIDE_ZONES_CONFIG,
} from "./hazard-sources";
import { createLogger } from "./logger";

const log = createLogger("local-hazards");

// Lazy-loaded caches for each dataset
let faultsFC: GeoJSON.FeatureCollection | null = null;
let fireFC: GeoJSON.FeatureCollection | null = null;
let liquefactionFC: GeoJSON.FeatureCollection | null = null;
let landslideZonesFC: GeoJSON.FeatureCollection | null = null;

function loadDataFile(filename: string): GeoJSON.FeatureCollection {
  const filePath = join(process.cwd(), "public", "data", filename);
  const raw = readFileSync(filePath, "utf-8");
  return JSON.parse(raw);
}

function ensureFaults(): GeoJSON.FeatureCollection {
  if (!faultsFC) {
    log.info("Loading faults data from disk");
    faultsFC = loadDataFile("faults.geojson");
    log.info("Faults loaded", { features: faultsFC.features.length });
  }
  return faultsFC;
}

function ensureFire(): GeoJSON.FeatureCollection {
  if (!fireFC) {
    log.info("Loading fire FHSZ data from disk");
    fireFC = loadDataFile("fire-fhsz.geojson");
    log.info("Fire FHSZ loaded", { features: fireFC.features.length });
  }
  return fireFC;
}

function ensureLiquefaction(): GeoJSON.FeatureCollection {
  if (!liquefactionFC) {
    log.info("Loading liquefaction data from disk");
    liquefactionFC = loadDataFile("liquefaction-zones.geojson");
    // Stamp colors
    for (const f of liquefactionFC.features) {
      const liq = String(f.properties?.LIQ ?? "");
      const risk = LIQ_TO_RISK[liq] ?? "high";
      f.properties = f.properties ?? {};
      f.properties._color =
        LIQUEFACTION_COLOR_BY_RISK[risk] ?? LIQUEFACTION_CONFIG.color;
    }
    log.info("Liquefaction loaded", {
      features: liquefactionFC.features.length,
    });
  }
  return liquefactionFC;
}

function ensureLandslideZones(): GeoJSON.FeatureCollection {
  if (!landslideZonesFC) {
    log.info("Loading landslide zones data from disk");
    landslideZonesFC = loadDataFile("landslide-zones.geojson");
    log.info("Landslide zones loaded", {
      features: landslideZonesFC.features.length,
    });
  }
  return landslideZonesFC;
}

/** Clip features to an envelope around the point (for map display) */
function clipToEnvelope(
  fc: GeoJSON.FeatureCollection,
  lon: number,
  lat: number,
  bufferDeg: number
): GeoJSON.Feature[] {
  const xmin = lon - bufferDeg;
  const xmax = lon + bufferDeg;
  const ymin = lat - bufferDeg;
  const ymax = lat + bufferDeg;

  return fc.features.filter((f) => {
    if (!f.geometry) return false;
    // Quick bbox check using first coordinate
    const coords = JSON.stringify(f.geometry);
    // Extract a sample coordinate to check rough proximity
    const match = coords.match(/\[([-\d.]+),([-\d.]+)\]/);
    if (!match) return false;
    const fx = parseFloat(match[1]);
    const fy = parseFloat(match[2]);
    // Generous check - if any coordinate is within 2x the buffer, include it
    return (
      fx >= xmin - bufferDeg &&
      fx <= xmax + bufferDeg &&
      fy >= ymin - bufferDeg &&
      fy <= ymax + bufferDeg
    );
  });
}

/** Better envelope filter using geometry bounding box */
function featuresInEnvelope(
  fc: GeoJSON.FeatureCollection,
  lon: number,
  lat: number,
  bufferDeg: number
): GeoJSON.Feature[] {
  const xmin = lon - bufferDeg;
  const xmax = lon + bufferDeg;
  const ymin = lat - bufferDeg;
  const ymax = lat + bufferDeg;

  return fc.features.filter((f) => {
    if (!f.geometry || !("coordinates" in f.geometry)) return false;
    const bbox = featureBBox(f);
    if (!bbox) return false;
    // Check if feature bbox overlaps with search envelope
    return bbox[0] <= xmax && bbox[2] >= xmin && bbox[1] <= ymax && bbox[3] >= ymin;
  });
}

function featureBBox(f: GeoJSON.Feature): [number, number, number, number] | null {
  if (!f.geometry || !("coordinates" in f.geometry)) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const walk = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === "number") {
      const [x, y] = c as number[];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    } else if (Array.isArray(c)) {
      for (const item of c) walk(item);
    }
  };
  walk(f.geometry.coordinates);
  if (minX === Infinity) return null;
  return [minX, minY, maxX, maxY];
}

// ~5km in degrees
const DISPLAY_BUFFER_DEG = 5000 / 111000;

const RISK_ORDER: RiskLevel[] = ["none", "low", "moderate", "high", "very-high"];

export function queryLocalFaults(
  lon: number,
  lat: number
): HazardResult {
  const fc = ensureFaults();
  const nearby = featuresInEnvelope(fc, lon, lat, DISPLAY_BUFFER_DEG);
  const { risk, description, detail } = classifyFaults(nearby, lon, lat);

  return {
    id: "faults",
    name: "Fault Zones",
    category: "seismic",
    risk,
    description,
    detail,
    color: "#7c3aed",
    geojson: nearby.length > 0 ? { type: "FeatureCollection", features: nearby } : null,
  };
}

export function queryLocalFire(
  lon: number,
  lat: number
): HazardResult {
  const fc = ensureFire();
  const nearby = featuresInEnvelope(fc, lon, lat, DISPLAY_BUFFER_DEG);
  const { risk, description, detail } = classifyFireSeverity(nearby, lon, lat);

  // Stamp per-feature colors and filter low/moderate for display
  const colorByRisk: Partial<Record<RiskLevel, string>> = {
    "very-high": "#dc2626",
    high: "#f97316",
  };
  const styledFeatures: GeoJSON.Feature[] = [];
  for (const feature of nearby) {
    const { risk: featureRisk } = classifyFireSeverity([feature]);
    if (featureRisk === "moderate" || featureRisk === "low") continue;
    feature.properties = {
      ...feature.properties,
      _color: colorByRisk[featureRisk] ?? "#eab308",
    };
    styledFeatures.push(feature);
  }

  const color = colorByRisk[risk] ?? "#eab308";

  return {
    id: "fire-fhsz",
    name: "Fire Hazard Severity Zones",
    category: "fire",
    risk,
    description,
    detail,
    color,
    geojson: styledFeatures.length > 0 ? { type: "FeatureCollection", features: styledFeatures } : null,
  };
}

export function queryLocalLiquefaction(
  lon: number,
  lat: number
): HazardResult {
  const fc = ensureLiquefaction();
  const point: GeoJSON.Feature<GeoJSON.Point> = {
    type: "Feature",
    properties: {},
    geometry: { type: "Point", coordinates: [lon, lat] },
  };

  const hits = fc.features.filter((f) => {
    if (!f.geometry) return false;
    if (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon") {
      return booleanPointInPolygon(
        point,
        f as GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>
      );
    }
    return false;
  });

  const { risk, description, detail } = classifyLiquefaction(hits);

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

export function queryLocalLandslideZones(
  lon: number,
  lat: number
): HazardResult {
  const fc = ensureLandslideZones();
  const point: GeoJSON.Feature<GeoJSON.Point> = {
    type: "Feature",
    properties: {},
    geometry: { type: "Point", coordinates: [lon, lat] },
  };

  const hits = fc.features.filter((f) => {
    if (!f.geometry) return false;
    if (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon") {
      return booleanPointInPolygon(
        point,
        f as GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>
      );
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
