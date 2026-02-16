import ngeohash from "ngeohash";

export function encodeGeohash(
  lat: number,
  lon: number,
  precision: number = 6
): string {
  return ngeohash.encode(lat, lon, precision);
}
