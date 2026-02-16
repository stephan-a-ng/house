import { NextRequest, NextResponse } from "next/server";
import { HAZARD_SOURCES } from "@/lib/hazard-sources";
import { queryHazardEndpoint } from "@/lib/arcgis-client";
import { MemoryCache } from "@/lib/cache";
import { encodeGeohash } from "@/lib/geohash";
import { HazardResult } from "@/lib/types";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/hazards");
const cache = new MemoryCache<HazardResult[]>();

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

  log.debug("Cache miss, querying sources", {
    sourceCount: HAZARD_SOURCES.length,
  });

  const settled = await Promise.allSettled(
    HAZARD_SOURCES.map((source) => queryHazardEndpoint(source, lon, lat))
  );

  const results: HazardResult[] = settled.map((outcome, i) => {
    if (outcome.status === "fulfilled") {
      return outcome.value;
    }
    return {
      id: HAZARD_SOURCES[i].id,
      name: HAZARD_SOURCES[i].name,
      category: HAZARD_SOURCES[i].category,
      risk: "none" as const,
      description: "Data unavailable",
      detail: "",
      color: HAZARD_SOURCES[i].color,
      geojson: null,
      error: outcome.reason?.message || "Query failed",
    };
  });

  const errorCount = results.filter((r) => r.error).length;
  log.info("Hazards query complete", {
    sourceCount: results.length,
    errorCount,
    geohash,
  });

  cache.set(geohash, results);
  return NextResponse.json({ results, lat, lon });
}
