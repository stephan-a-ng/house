import { describe, it, expect, vi } from "vitest";
import { geocodeAddress } from "../geocoder";

function mockFetch(body: unknown, status = 200): typeof fetch {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as unknown as typeof fetch;
}

describe("geocodeAddress", () => {
  it("returns coordinates for a valid CA address", async () => {
    const fetchFn = mockFetch({
      result: {
        addressMatches: [
          {
            matchedAddress: "100 MAIN ST, LOS ANGELES, CA, 90012",
            coordinates: { x: -118.25, y: 34.05 },
            addressComponents: { state: "CA" },
          },
        ],
      },
    });

    const result = await geocodeAddress("100 Main St, Los Angeles, CA", fetchFn);
    expect(result.lat).toBe(34.05);
    expect(result.lon).toBe(-118.25);
    expect(result.matchedAddress).toContain("LOS ANGELES");
  });

  it("throws for non-CA addresses", async () => {
    const fetchFn = mockFetch({
      result: {
        addressMatches: [
          {
            matchedAddress: "100 MAIN ST, NEW YORK, NY, 10001",
            coordinates: { x: -74.0, y: 40.7 },
            addressComponents: { state: "NY" },
          },
        ],
      },
    });

    await expect(
      geocodeAddress("100 Main St, New York, NY", fetchFn)
    ).rejects.toThrow("only supports California");
  });

  it("throws when no matches found", async () => {
    const fetchFn = mockFetch({
      result: { addressMatches: [] },
    });

    await expect(
      geocodeAddress("asdfasdf nonexistent", fetchFn)
    ).rejects.toThrow("Address not found");
  });

  it("throws on HTTP error", async () => {
    const fetchFn = mockFetch({}, 500);

    await expect(
      geocodeAddress("100 Main St", fetchFn)
    ).rejects.toThrow("Geocoder returned 500");
  });
});
