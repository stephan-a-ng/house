import { GeocodedAddress } from "./types";
import { createLogger } from "./logger";

const log = createLogger("geocoder");

const CENSUS_GEOCODER_URL =
  "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress";

export async function geocodeAddress(
  address: string,
  fetchFn: typeof fetch = globalThis.fetch
): Promise<GeocodedAddress> {
  log.info("Geocoding address", { address });

  const params = new URLSearchParams({
    address,
    benchmark: "Public_AR_Current",
    format: "json",
  });

  const data = await log.time("Census API request", async () => {
    const response = await fetchFn(`${CENSUS_GEOCODER_URL}?${params}`, {
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Geocoder returned ${response.status}`);
    }

    return response.json();
  });

  const matches = data?.result?.addressMatches;
  log.info("Geocoder matches", { count: matches?.length ?? 0 });

  if (!matches || matches.length === 0) {
    throw new Error("Address not found. Please enter a valid California address.");
  }

  const match = matches[0];
  const coords = match.coordinates;
  const state = match.addressComponents?.state;

  if (state && state !== "CA") {
    log.warn("Non-California address rejected", { state, address: match.matchedAddress });
    throw new Error(
      `This tool only supports California addresses. "${match.matchedAddress}" is in ${state}.`
    );
  }

  return {
    lat: coords.y,
    lon: coords.x,
    matchedAddress: match.matchedAddress,
  };
}
