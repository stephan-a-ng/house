import { describe, it, expect } from "vitest";
import {
  classifyRoadProximity,
  overpassToGeoJSON,
  splitByRoadClass,
  buildOverpassQuery,
} from "../roads";

function makeRoadFeature(highway: string, name: string): GeoJSON.Feature {
  return {
    type: "Feature",
    geometry: {
      type: "LineString",
      coordinates: [
        [-122.27, 37.87],
        [-122.28, 37.87],
      ],
    },
    properties: { highway, name, ref: "" },
  };
}

describe("classifyRoadProximity", () => {
  it("returns none for empty features", () => {
    const result = classifyRoadProximity([]);
    expect(result.risk).toBe("none");
    expect(result.description).toBe("No major roads nearby");
  });

  it("returns high for motorway", () => {
    const result = classifyRoadProximity([
      makeRoadFeature("motorway", "I-580"),
    ]);
    expect(result.risk).toBe("high");
    expect(result.description).toBe("Near highway/freeway");
    expect(result.detail).toContain("I-580");
  });

  it("returns high for trunk road", () => {
    const result = classifyRoadProximity([
      makeRoadFeature("trunk", "US-101"),
    ]);
    expect(result.risk).toBe("high");
    expect(result.description).toBe("Near highway/freeway");
  });

  it("returns high for motorway_link", () => {
    const result = classifyRoadProximity([
      makeRoadFeature("motorway_link", "I-580 on-ramp"),
    ]);
    expect(result.risk).toBe("high");
  });

  it("returns moderate for primary road", () => {
    const result = classifyRoadProximity([
      makeRoadFeature("primary", "Mission Blvd"),
    ]);
    expect(result.risk).toBe("moderate");
    expect(result.description).toBe("Near major arterial road");
  });

  it("returns low for secondary road", () => {
    const result = classifyRoadProximity([
      makeRoadFeature("secondary", "D Street"),
    ]);
    expect(result.risk).toBe("low");
    expect(result.description).toBe("Near collector road");
  });

  it("highway takes priority over arterial", () => {
    const result = classifyRoadProximity([
      makeRoadFeature("secondary", "D Street"),
      makeRoadFeature("motorway", "I-580"),
    ]);
    expect(result.risk).toBe("high");
    expect(result.detail).toContain("I-580");
    expect(result.detail).toContain("D Street");
  });

  it("arterial takes priority over collector", () => {
    const result = classifyRoadProximity([
      makeRoadFeature("secondary", "D Street"),
      makeRoadFeature("primary", "Mission Blvd"),
    ]);
    expect(result.risk).toBe("moderate");
  });

  it("deduplicates road names", () => {
    const result = classifyRoadProximity([
      makeRoadFeature("motorway", "I-580"),
      makeRoadFeature("motorway", "I-580"),
    ]);
    expect(result.detail).toBe("Roads: I-580");
  });
});

describe("overpassToGeoJSON", () => {
  it("converts way elements to LineString features", () => {
    const data = {
      elements: [
        { type: "node" as const, id: 1, lat: 37.87, lon: -122.27 },
        { type: "node" as const, id: 2, lat: 37.87, lon: -122.28 },
        {
          type: "way" as const,
          id: 100,
          nodes: [1, 2],
          tags: { highway: "motorway", name: "I-580", ref: "I-580" },
        },
      ],
    };
    const geojson = overpassToGeoJSON(data);
    expect(geojson.features).toHaveLength(1);
    expect(geojson.features[0].geometry.type).toBe("LineString");
    expect(geojson.features[0].properties?.highway).toBe("motorway");
    expect(geojson.features[0].properties?.name).toBe("I-580");
  });

  it("skips ways with fewer than 2 resolved nodes", () => {
    const data = {
      elements: [
        { type: "node" as const, id: 1, lat: 37.87, lon: -122.27 },
        {
          type: "way" as const,
          id: 100,
          nodes: [1, 999],
          tags: { highway: "motorway", name: "I-580" },
        },
      ],
    };
    const geojson = overpassToGeoJSON(data);
    expect(geojson.features).toHaveLength(0);
  });

  it("skips non-major highway types", () => {
    const data = {
      elements: [
        { type: "node" as const, id: 1, lat: 37.87, lon: -122.27 },
        { type: "node" as const, id: 2, lat: 37.87, lon: -122.28 },
        {
          type: "way" as const,
          id: 100,
          nodes: [1, 2],
          tags: { highway: "residential", name: "Oak St" },
        },
      ],
    };
    const geojson = overpassToGeoJSON(data);
    expect(geojson.features).toHaveLength(0);
  });

  it("returns empty collection for no elements", () => {
    const geojson = overpassToGeoJSON({ elements: [] });
    expect(geojson.features).toHaveLength(0);
  });
});

describe("splitByRoadClass", () => {
  it("separates freeways from arterials", () => {
    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        makeRoadFeature("motorway", "I-580"),
        makeRoadFeature("primary", "Mission Blvd"),
        makeRoadFeature("trunk", "US-101"),
        makeRoadFeature("secondary", "D Street"),
      ],
    };
    const { freeways, arterials } = splitByRoadClass(geojson);
    expect(freeways.features).toHaveLength(2);
    expect(arterials.features).toHaveLength(2);
    expect(freeways.features[0].properties?.highway).toBe("motorway");
    expect(freeways.features[1].properties?.highway).toBe("trunk");
    expect(arterials.features[0].properties?.highway).toBe("primary");
    expect(arterials.features[1].properties?.highway).toBe("secondary");
  });

  it("handles empty collection", () => {
    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [],
    };
    const { freeways, arterials } = splitByRoadClass(geojson);
    expect(freeways.features).toHaveLength(0);
    expect(arterials.features).toHaveLength(0);
  });
});

describe("buildOverpassQuery", () => {
  it("generates separate way selectors per highway type (OR logic)", () => {
    const query = buildOverpassQuery(37.87, -122.27, 0.35);
    expect(query).toContain("around:");
    expect(query).toContain("37.87");
    expect(query).toContain("-122.27");
    expect(query).toContain("motorway");
    expect(query).toContain("secondary");

    // Each highway type must have its own way[] selector — not combined on one way
    expect(query).toContain('way["highway"="motorway"]');
    expect(query).toContain('way["highway"="trunk"]');
    expect(query).toContain('way["highway"="primary"]');
    expect(query).toContain('way["highway"="secondary"]');

    // Should NOT have concatenated filters on a single way (AND logic bug)
    expect(query).not.toContain('["highway"="motorway"]["highway"="trunk"]');
  });

  // Enable this test manually to verify Overpass API returns CA-24 near Shafter Ave
  it.skip("live: detects CA-24 freeway near 5466 Shafter Ave, Oakland", async () => {
    const lat = 37.8462;
    const lon = -122.2428;
    const query = buildOverpassQuery(lat, lon, 0.35);

    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
    });
    const data = await response.json();
    const geojson = overpassToGeoJSON(data);
    const names = geojson.features.map((f) => f.properties?.name || f.properties?.ref);

    expect(names.some((n) => /24/.test(n as string))).toBe(true);
  }, 15000);
});
