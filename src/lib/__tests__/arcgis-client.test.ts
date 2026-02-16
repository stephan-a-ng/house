import { describe, it, expect, vi } from "vitest";
import { queryHazardEndpoint } from "../arcgis-client";
import { HazardSourceConfig } from "../types";
import { makeFeature } from "../__fixtures__/arcgis-responses";

function mockFetch(body: unknown, status = 200): typeof fetch {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as unknown as typeof fetch;
}

const baseSource: HazardSourceConfig = {
  id: "test-source",
  name: "Test Source",
  category: "seismic",
  url: "https://example.com/arcgis/rest/services/Test/MapServer/0/query",
  color: "#ff0000",
  queryType: "point",
  extractRisk: (features) => ({
    risk: features.length > 0 ? "high" : "none",
    description: features.length > 0 ? "Found hazards" : "No hazards",
    detail: `${features.length} features`,
  }),
};

describe("queryHazardEndpoint", () => {
  it("returns classified result for features", async () => {
    const feature = makeFeature({ name: "test" });
    const fetchFn = mockFetch({
      features: [feature],
    });

    const result = await queryHazardEndpoint(baseSource, -118.25, 34.05, fetchFn);

    expect(result.risk).toBe("high");
    expect(result.description).toBe("Found hazards");
    expect(result.geojson).not.toBeNull();
    expect(result.geojson?.features).toHaveLength(1);
  });

  it("returns none for empty features", async () => {
    const fetchFn = mockFetch({ features: [] });

    const result = await queryHazardEndpoint(baseSource, -118.25, 34.05, fetchFn);

    expect(result.risk).toBe("none");
    expect(result.geojson).toBeNull();
  });

  it("returns none with error on HTTP failure", async () => {
    const fetchFn = mockFetch({}, 503);

    const result = await queryHazardEndpoint(baseSource, -118.25, 34.05, fetchFn);

    expect(result.risk).toBe("none");
    expect(result.error).toContain("503");
  });

  it("handles ArcGIS JSON error gracefully", async () => {
    const fetchFn = mockFetch({
      error: { message: "Layer not found", code: 400 },
    });

    const result = await queryHazardEndpoint(baseSource, -118.25, 34.05, fetchFn);

    expect(result.risk).toBe("none");
    expect(result.error).toContain("Layer not found");
  });

  it("uses identify URL pattern for identify queryType", async () => {
    const identifySource: HazardSourceConfig = {
      ...baseSource,
      queryType: "identify",
    };

    const fetchFn = mockFetch({
      results: [
        { attributes: { name: "test" }, value: "5" },
      ],
    });

    const result = await queryHazardEndpoint(identifySource, -118.25, 34.05, fetchFn);

    expect(result.id).toBe("test-source");
    // Verify the fetch was called with /identify URL
    const callUrl = (fetchFn as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(callUrl).toContain("/identify");
  });
});
