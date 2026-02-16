import { NextRequest, NextResponse } from "next/server";
import { geocodeAddress } from "@/lib/geocoder";
import { MemoryCache } from "@/lib/cache";
import { GeocodedAddress } from "@/lib/types";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/geocode");
const cache = new MemoryCache<GeocodedAddress>();

function normalizeAddress(address: string): string {
  return address.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");

  if (!address || address.trim().length === 0) {
    return NextResponse.json(
      { error: "Missing address parameter" },
      { status: 400 }
    );
  }

  log.info("Geocode request received", { address });

  const cacheKey = normalizeAddress(address);
  const cached = cache.get(cacheKey);
  if (cached) {
    log.info("Cache hit", { address });
    return NextResponse.json(cached);
  }

  log.debug("Cache miss", { address });

  try {
    const result = await geocodeAddress(address);
    cache.set(cacheKey, result);
    log.info("Geocode success", {
      lat: result.lat,
      lon: result.lon,
      matchedAddress: result.matchedAddress,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Geocoding failed";
    log.error("Geocode failed", { address, error: message });
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
