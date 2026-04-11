import { NextRequest, NextResponse } from "next/server";
import { queryMajorRoads, ROADS_CONFIG } from "@/lib/roads";
import { MemoryCache } from "@/lib/cache";
import { encodeGeohash } from "@/lib/geohash";
import { HazardResult } from "@/lib/types";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/roads");
const cache = new MemoryCache<HazardResult>();

export async function GET(request: NextRequest) {
  const lon = parseFloat(request.nextUrl.searchParams.get("lon") ?? "");
  const lat = parseFloat(request.nextUrl.searchParams.get("lat") ?? "");

  if (isNaN(lon) || isNaN(lat)) {
    return NextResponse.json(
      { error: "Missing or invalid lon/lat parameters" },
      { status: 400 }
    );
  }

  log.info("Roads request received", { lat, lon });

  const geohash = encodeGeohash(lat, lon, 6);
  const cached = cache.get(geohash);
  if (cached) {
    log.info("Cache hit", { geohash });
    return NextResponse.json({ result: cached, cached: true });
  }

  try {
    const { geojson, risk, description, detail } = await queryMajorRoads(lat, lon);

    const result: HazardResult = {
      id: ROADS_CONFIG.id,
      name: ROADS_CONFIG.name,
      category: ROADS_CONFIG.category,
      risk,
      description,
      detail,
      color: ROADS_CONFIG.color,
      geojson,
    };

    cache.set(geohash, result);
    log.info("Roads query complete", { geohash, risk });
    return NextResponse.json({ result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Road query failed";
    log.error("Roads query failed", { error: message });

    const result: HazardResult = {
      id: ROADS_CONFIG.id,
      name: ROADS_CONFIG.name,
      category: ROADS_CONFIG.category,
      risk: "none",
      description: "Road data unavailable",
      detail: "",
      color: ROADS_CONFIG.color,
      geojson: null,
      error: message,
    };

    return NextResponse.json({ result });
  }
}
