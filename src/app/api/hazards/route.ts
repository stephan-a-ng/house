import { NextRequest, NextResponse } from "next/server";
import { HAZARD_SOURCES } from "@/lib/hazard-sources";
import { queryHazardEndpoint } from "@/lib/arcgis-client";
import {
  queryLocalFaults,
  queryLocalFire,
  queryLocalLiquefaction,
  queryLocalLandslideZones,
} from "@/lib/local-hazards";
import { MemoryCache } from "@/lib/cache";
import { encodeGeohash } from "@/lib/geohash";
import { HazardResult } from "@/lib/types";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/hazards");
const cache = new MemoryCache<HazardResult[]>();

// Sources that still require external API calls (flood + landslide raster)
const API_SOURCES = HAZARD_SOURCES.filter((s) =>
  s.id.startsWith("flood-") || s.id === "landslide"
);

export async function GET(request: NextRequest) {
  const lon = parseFloat(request.nextUrl.searchParams.get("lon") ?? "");
  const lat = parseFloat(request.nextUrl.searchParams.get("lat") ?? "");

  if (isNaN(lon) || isNaN(lat)) {
    return NextResponse.json(
      { error: "Missing or invalid lon/lat parameters" },
      { status: 400 }
    );
  }

  log.info("Hazards request received", { lat, lon });

  const geohash = encodeGeohash(lat, lon, 6);
  const cached = cache.get(geohash);
  if (cached) {
    log.info("Cache hit", { geohash });
    return NextResponse.json({ results: cached, lat, lon, cached: true });
  }

  // Local data queries (instant, no network)
  const localResults: HazardResult[] = [];
  try {
    localResults.push(queryLocalFaults(lon, lat));
  } catch (err) {
    log.error("Local faults query failed", { error: (err as Error).message });
  }
  try {
    localResults.push(queryLocalFire(lon, lat));
  } catch (err) {
    log.error("Local fire query failed", { error: (err as Error).message });
  }
  try {
    localResults.push(queryLocalLiquefaction(lon, lat));
  } catch (err) {
    log.error("Local liquefaction query failed", { error: (err as Error).message });
  }
  try {
    localResults.push(queryLocalLandslideZones(lon, lat));
  } catch (err) {
    log.error("Local landslide zones query failed", { error: (err as Error).message });
  }

  // External API queries (flood zones + landslide susceptibility raster)
  const settled = await Promise.allSettled(
    API_SOURCES.map((source) => queryHazardEndpoint(source, lon, lat))
  );

  const apiResults: HazardResult[] = settled.map((outcome, i) => {
    if (outcome.status === "fulfilled") {
      return outcome.value;
    }
    return {
      id: API_SOURCES[i].id,
      name: API_SOURCES[i].name,
      category: API_SOURCES[i].category,
      risk: "none" as const,
      description: "Data unavailable",
      detail: "",
      color: API_SOURCES[i].color,
      geojson: null,
      error: outcome.reason?.message || "Query failed",
    };
  });

  const results = [...localResults, ...apiResults];

  const errorCount = results.filter((r) => r.error).length;
  log.info("Hazards query complete", {
    sourceCount: results.length,
    localCount: localResults.length,
    apiCount: apiResults.length,
    errorCount,
    geohash,
  });

  cache.set(geohash, results);
  return NextResponse.json({ results, lat, lon });
}
