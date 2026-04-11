import { describe, it, expect } from "vitest";
import { assessLiquefactionRisk } from "../liquefaction";

const insidePolygon: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { LIQ: "H" },
      geometry: {
        type: "Polygon",
        coordinates: [[
          [-122.30, 37.86],
          [-122.28, 37.86],
          [-122.28, 37.88],
          [-122.30, 37.88],
          [-122.30, 37.86],
        ]],
      },
    },
  ],
};

describe("assessLiquefactionRisk", () => {
  it("returns high risk when point is inside a zone with LIQ=H", () => {
    const result = assessLiquefactionRisk(insidePolygon, -122.29, 37.87);
    expect(result.risk).toBe("high");
    expect(result.id).toBe("liquefaction");
    expect(result.color).toBe("#f97316");
    expect(result.geojson).toBe(insidePolygon);
  });

  it("returns none when point is outside all zones", () => {
    const result = assessLiquefactionRisk(insidePolygon, -122.50, 37.50);
    expect(result.risk).toBe("none");
    expect(result.id).toBe("liquefaction");
    expect(result.geojson).toBe(insidePolygon);
  });

  it("always attaches the full geojson regardless of risk", () => {
    const outside = assessLiquefactionRisk(insidePolygon, -122.50, 37.50);
    const inside = assessLiquefactionRisk(insidePolygon, -122.29, 37.87);
    expect(outside.geojson).toBe(insidePolygon);
    expect(inside.geojson).toBe(insidePolygon);
  });

  it("returns very-high risk and red color for LIQ=VH", () => {
    const vhPolygon: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { LIQ: "VH" },
          geometry: {
            type: "Polygon",
            coordinates: [[
              [-122.30, 37.86],
              [-122.28, 37.86],
              [-122.28, 37.88],
              [-122.30, 37.88],
              [-122.30, 37.86],
            ]],
          },
        },
      ],
    };
    const result = assessLiquefactionRisk(vhPolygon, -122.29, 37.87);
    expect(result.risk).toBe("very-high");
    expect(result.color).toBe("#dc2626");
  });

  it("picks highest severity when overlapping zones", () => {
    const overlapping: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { LIQ: "L" },
          geometry: {
            type: "Polygon",
            coordinates: [[
              [-122.31, 37.85],
              [-122.27, 37.85],
              [-122.27, 37.89],
              [-122.31, 37.89],
              [-122.31, 37.85],
            ]],
          },
        },
        {
          type: "Feature",
          properties: { LIQ: "M" },
          geometry: {
            type: "Polygon",
            coordinates: [[
              [-122.30, 37.86],
              [-122.28, 37.86],
              [-122.28, 37.88],
              [-122.30, 37.88],
              [-122.30, 37.86],
            ]],
          },
        },
      ],
    };
    const result = assessLiquefactionRisk(overlapping, -122.29, 37.87);
    expect(result.risk).toBe("moderate");
    expect(result.color).toBe("#eab308");
  });

  it("handles MultiPolygon geometries", () => {
    const multiPoly: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { LIQ: "H" },
          geometry: {
            type: "MultiPolygon",
            coordinates: [
              [[[-122.30, 37.86], [-122.28, 37.86], [-122.28, 37.88], [-122.30, 37.88], [-122.30, 37.86]]],
              [[[-122.35, 37.80], [-122.33, 37.80], [-122.33, 37.82], [-122.35, 37.82], [-122.35, 37.80]]],
            ],
          },
        },
      ],
    };
    const result = assessLiquefactionRisk(multiPoly, -122.34, 37.81);
    expect(result.risk).toBe("high");
    expect(result.color).toBe("#f97316");
  });

  it("falls back to high for legacy data without LIQ field", () => {
    const legacyPolygon: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { ZONE: "Liquefaction" },
          geometry: {
            type: "Polygon",
            coordinates: [[
              [-122.30, 37.86],
              [-122.28, 37.86],
              [-122.28, 37.88],
              [-122.30, 37.88],
              [-122.30, 37.86],
            ]],
          },
        },
      ],
    };
    const result = assessLiquefactionRisk(legacyPolygon, -122.29, 37.87);
    expect(result.risk).toBe("high");
  });
});
