import { describe, it, expect, vi } from "vitest";
import { queryHazardEndpoint } from "../arcgis-client";
import { HazardSourceConfig } from "../types";
import { classifyFireSeverity, classifyLandslide, classifyLiquefaction } from "../hazard-sources";
import { makeFeature, fireMixedFeatures } from "../__fixtures__/arcgis-responses";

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

  it("stamps per-feature _color and filters out moderate/low features", async () => {
    const fireSource: HazardSourceConfig = {
      ...baseSource,
      id: "fire-sra",
      name: "Fire Severity (SRA)",
      category: "fire",
      color: "#eab308",
      colorByRisk: {
        "very-high": "#dc2626",
        high: "#f97316",
      },
      queryType: "envelope",
      bufferMeters: 5000,
      extractRisk: classifyFireSeverity,
    };

    const fetchFn = mockFetch({
      features: fireMixedFeatures.map((f) => ({ ...f, properties: { ...f.properties } })),
    });

    const result = await queryHazardEndpoint(fireSource, -122.28, 37.91, fetchFn);

    // Overall risk should be the max severity (Very High)
    expect(result.risk).toBe("very-high");
    expect(result.color).toBe("#dc2626");

    // Moderate features should be filtered out, only very-high remains
    expect(result.geojson).not.toBeNull();
    const features = result.geojson!.features;
    expect(features).toHaveLength(1);

    const veryHighFeature = features.find((f) => f.properties?.HAZ_CLASS === "Very High");
    expect(veryHighFeature?.properties?._color).toBe("#dc2626");

    // Moderate feature should not be present
    const moderateFeature = features.find((f) => f.properties?.HAZ_CLASS === "Moderate");
    expect(moderateFeature).toBeUndefined();
  });

  it("extracts pixel value from identify attributes when r.value is missing", async () => {
    const identifySource: HazardSourceConfig = {
      ...baseSource,
      queryType: "identify",
      extractRisk: classifyLandslide,
    };
    const fetchFn = mockFetch({
      results: [{
        layerId: 0,
        layerName: "Landslide Susceptiblity Classes",
        attributes: { "Raster.Value": "7", "UniqueValue.Pixel Value": "7" },
      }],
    });
    const result = await queryHazardEndpoint(identifySource, -118.38, 33.76, fetchFn);
    expect(result.risk).toBe("high");
    expect(result.description).toContain("High risk of landslides");
  });

  it("uses r.value when present in identify results", async () => {
    const identifySource: HazardSourceConfig = {
      ...baseSource,
      queryType: "identify",
      extractRisk: classifyLandslide,
    };
    const fetchFn = mockFetch({
      results: [{ attributes: {}, value: "9" }],
    });
    const result = await queryHazardEndpoint(identifySource, -118.25, 34.05, fetchFn);
    expect(result.risk).toBe("very-high");
  });

  it("returns liquefaction features with geojson for point query", async () => {
    const liqSource: HazardSourceConfig = {
      ...baseSource,
      id: "liquefaction",
      queryType: "point",
      extractRisk: classifyLiquefaction,
    };
    const fetchFn = mockFetch({
      features: [makeFeature({ OBJECTID: 259, Shape_Area: 3191617 })],
    });
    const result = await queryHazardEndpoint(liqSource, -122.436, 37.802, fetchFn);
    expect(result.risk).toBe("high");
    expect(result.geojson).not.toBeNull();
    expect(result.geojson?.features).toHaveLength(1);
  });
});
