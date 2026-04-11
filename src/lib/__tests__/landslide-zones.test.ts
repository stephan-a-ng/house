import { describe, it, expect } from "vitest";
import { assessLandslideZoneRisk } from "../landslide-zones";

const insidePolygon: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { zone: "Landslide" },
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

describe("assessLandslideZoneRisk", () => {
  it("returns high risk when point is inside a zone", () => {
    const result = assessLandslideZoneRisk(insidePolygon, -122.29, 37.87);
    expect(result.risk).toBe("high");
    expect(result.id).toBe("landslide-zones");
    expect(result.geojson).toBe(insidePolygon);
  });

  it("returns none when point is outside all zones", () => {
    const result = assessLandslideZoneRisk(insidePolygon, -122.50, 37.50);
    expect(result.risk).toBe("none");
    expect(result.id).toBe("landslide-zones");
    expect(result.geojson).toBe(insidePolygon);
  });

  it("always attaches the full geojson regardless of risk", () => {
    const outside = assessLandslideZoneRisk(insidePolygon, -122.50, 37.50);
    const inside = assessLandslideZoneRisk(insidePolygon, -122.29, 37.87);
    expect(outside.geojson).toBe(insidePolygon);
    expect(inside.geojson).toBe(insidePolygon);
  });

  it("handles MultiPolygon geometries", () => {
    const multiPoly: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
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
    const result = assessLandslideZoneRisk(multiPoly, -122.34, 37.81);
    expect(result.risk).toBe("high");
  });
});
