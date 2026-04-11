import { describe, it, expect } from "vitest";
import {
  classifyFaults,
  classifyLandslide,
  classifyLandslideZones,
  classifyLiquefaction,
  classifyFireSeverity,
  classifyFlood,
} from "../hazard-sources";
import {
  faultFeatures,
  cgsFaultFeatures,
  cgsFaultFeaturesNoHistoric,
  landslideFeatures,
  landslideVeryHighFeatures,
  landslideLowFeatures,
  landslideZeroFeatures,
  fireFeatures,
  fireModerateFeatures,
  fireCodeFeatures,
  floodHighFeatures,
  floodModerateFeatures,
  emptyFeatures,
  makeFeature,
  makeLineFeature,
  makePolygonFeature,
} from "../__fixtures__/arcgis-responses";

describe("classifyFaults", () => {
  it("returns none for empty features", () => {
    const result = classifyFaults(emptyFeatures);
    expect(result.risk).toBe("none");
  });

  it("returns high for USGS-style fault names", () => {
    const result = classifyFaults(faultFeatures);
    expect(result.risk).toBe("high");
    expect(result.detail).toContain("San Andreas");
  });

  it("returns very-high for historically active faults", () => {
    const result = classifyFaults(cgsFaultFeatures);
    expect(result.risk).toBe("very-high");
    expect(result.description).toContain("historically active");
  });

  it("returns high for non-historic faults", () => {
    const result = classifyFaults(cgsFaultFeaturesNoHistoric);
    expect(result.risk).toBe("high");
    expect(result.description).toContain("Quaternary");
  });
});

describe("classifyLandslide", () => {
  it("returns none for empty features", () => {
    const result = classifyLandslide(emptyFeatures);
    expect(result.risk).toBe("none");
  });

  it("returns none for pixelValue 0", () => {
    const result = classifyLandslide(landslideZeroFeatures);
    expect(result.risk).toBe("none");
  });

  it("returns low for pixelValue 3", () => {
    const result = classifyLandslide(landslideLowFeatures);
    expect(result.risk).toBe("low");
  });

  it("returns moderate for pixelValue 5", () => {
    const features = [makeFeature({ pixelValue: "5" })];
    const result = classifyLandslide(features);
    expect(result.risk).toBe("moderate");
  });

  it("returns high for pixelValue 7", () => {
    const result = classifyLandslide(landslideFeatures);
    expect(result.risk).toBe("high");
  });

  it("returns very-high for pixelValue 9", () => {
    const result = classifyLandslide(landslideVeryHighFeatures);
    expect(result.risk).toBe("very-high");
  });

  it("reads Raster.Value when pixelValue is missing", () => {
    const features = [makeFeature({ "Raster.Value": "7" })];
    const result = classifyLandslide(features);
    expect(result.risk).toBe("high");
  });
});

describe("classifyLiquefaction", () => {
  it("returns none for empty features", () => {
    const result = classifyLiquefaction(emptyFeatures);
    expect(result.risk).toBe("none");
    expect(result.description).toContain("Not in a mapped liquefaction zone");
  });

  it("returns very-high for LIQ=VH", () => {
    const features = [makeFeature({ LIQ: "VH" })];
    const result = classifyLiquefaction(features);
    expect(result.risk).toBe("very-high");
    expect(result.description).toContain("Very High");
  });

  it("returns high for LIQ=H", () => {
    const features = [makeFeature({ LIQ: "H" })];
    const result = classifyLiquefaction(features);
    expect(result.risk).toBe("high");
    expect(result.description).toContain("High");
  });

  it("returns moderate for LIQ=M", () => {
    const features = [makeFeature({ LIQ: "M" })];
    const result = classifyLiquefaction(features);
    expect(result.risk).toBe("moderate");
    expect(result.description).toContain("Moderate");
  });

  it("returns low for LIQ=L", () => {
    const features = [makeFeature({ LIQ: "L" })];
    const result = classifyLiquefaction(features);
    expect(result.risk).toBe("low");
    expect(result.description).toContain("Low");
  });

  it("returns none for LIQ=VL", () => {
    const features = [makeFeature({ LIQ: "VL" })];
    const result = classifyLiquefaction(features);
    expect(result.risk).toBe("none");
    expect(result.description).toContain("Very Low");
  });

  it("returns highest severity when multiple zones overlap", () => {
    const features = [
      makeFeature({ LIQ: "L" }),
      makeFeature({ LIQ: "VH" }),
      makeFeature({ LIQ: "M" }),
    ];
    const result = classifyLiquefaction(features);
    expect(result.risk).toBe("very-high");
    expect(result.description).toContain("Very High");
    expect(result.detail).toContain("3 liquefaction zone(s)");
  });

  it("falls back to high when LIQ field is missing (legacy data)", () => {
    const features = [makeFeature({ ZONE: "Liquefaction" })];
    const result = classifyLiquefaction(features);
    expect(result.risk).toBe("high");
    expect(result.description).toContain("In a liquefaction zone");
  });
});

describe("classifyFireSeverity", () => {
  it("returns none for empty features", () => {
    const result = classifyFireSeverity(emptyFeatures);
    expect(result.risk).toBe("none");
  });

  it("returns very-high for HAZ_CLASS Very High", () => {
    const result = classifyFireSeverity(fireFeatures);
    expect(result.risk).toBe("very-high");
    expect(result.description).toContain("Very High");
  });

  it("returns moderate for FHSZ Moderate", () => {
    const result = classifyFireSeverity(fireModerateFeatures);
    expect(result.risk).toBe("moderate");
  });

  it("returns very-high for HAZ_CODE 3", () => {
    const result = classifyFireSeverity(fireCodeFeatures);
    expect(result.risk).toBe("very-high");
  });
});

describe("classifyFlood", () => {
  it("returns none for empty features", () => {
    const result = classifyFlood(emptyFeatures);
    expect(result.risk).toBe("none");
  });

  it("returns high for AE flood zone", () => {
    const result = classifyFlood(floodHighFeatures);
    expect(result.risk).toBe("high");
    expect(result.description).toContain("100-year");
  });

  it("returns moderate for X500 flood zone", () => {
    const result = classifyFlood(floodModerateFeatures);
    expect(result.risk).toBe("moderate");
    expect(result.description).toContain("500-year");
  });

  it("returns high for V zone", () => {
    const features = [makeFeature({ FLD_ZONE: "V" })];
    const result = classifyFlood(features);
    expect(result.risk).toBe("high");
  });

  it("returns none for AREA OF MINIMAL FLOOD HAZARD", () => {
    const features = [
      makeFeature({ ZONE_SUBTY: "AREA OF MINIMAL FLOOD HAZARD" }),
    ];
    const result = classifyFlood(features);
    expect(result.risk).toBe("none");
    expect(result.description).toContain("Minimal");
  });

  it("returns none for Zone X (unshaded)", () => {
    const features = [makeFeature({ FLD_ZONE: "X" })];
    const result = classifyFlood(features);
    expect(result.risk).toBe("none");
  });
});

describe("classifyLandslideZones", () => {
  it("returns none for empty features", () => {
    const result = classifyLandslideZones(emptyFeatures);
    expect(result.risk).toBe("none");
    expect(result.description).toContain("Not in an earthquake landslide zone");
  });

  it("returns high when features are present", () => {
    const features = [makeFeature({ zone: "Landslide" })];
    const result = classifyLandslideZones(features);
    expect(result.risk).toBe("high");
    expect(result.description).toContain("Earthquakes may trigger landslides");
  });

  it("returns high for multiple zones", () => {
    const features = [
      makeFeature({ zone: "Landslide" }),
      makeFeature({ zone: "Landslide" }),
    ];
    const result = classifyLandslideZones(features);
    expect(result.risk).toBe("high");
  });
});

describe("classifyFaults with coordinates", () => {
  const lineFaults = [
    makeLineFeature(
      { Name: "Hayward Fault", AGE_GROUP: "Historic" },
      [[-122.26, 37.85], [-122.24, 37.85]]
    ),
  ];

  it("returns very-high when point is on the fault line", () => {
    const result = classifyFaults(lineFaults, -122.25, 37.85);
    expect(result.risk).toBe("very-high");
    expect(result.description).toContain("shearing");
  });

  it("returns high when point is 0.1-0.2 mi from fault", () => {
    const result = classifyFaults(lineFaults, -122.25, 37.8522);
    expect(result.risk).toBe("high");
    expect(result.description).toContain("retrofit");
  });

  it("returns moderate when point is 0.2-1.0 mi from fault", () => {
    const result = classifyFaults(lineFaults, -122.25, 37.8572);
    expect(result.risk).toBe("moderate");
    expect(result.description).toContain("Hayward Fault");
  });

  it("returns low when point is > 1.0 mi from fault", () => {
    const result = classifyFaults(lineFaults, -122.25, 37.879);
    expect(result.risk).toBe("low");
    expect(result.description).toContain("mi from");
  });

  it("includes distance in description", () => {
    const result = classifyFaults(lineFaults, -122.25, 37.8572);
    expect(result.description).toMatch(/~[\d.]+ mi from/);
  });

  it("handles MultiLineString geometry", () => {
    const multiLineFault: GeoJSON.Feature = {
      type: "Feature",
      properties: { Name: "Test Fault", AGE_GROUP: "Historic" },
      geometry: {
        type: "MultiLineString",
        coordinates: [
          [[-122.26, 37.85], [-122.24, 37.85]],
          [[-122.26, 37.86], [-122.24, 37.86]],
        ],
      },
    };
    const result = classifyFaults([multiLineFault], -122.25, 37.85);
    expect(result.risk).toBe("very-high");
  });

  it("falls back to presence-based when features have no line geometry", () => {
    // Point features don't have LineString geometry
    const result = classifyFaults(faultFeatures, -118.25, 34.05);
    expect(result.risk).toBe("high");
    expect(result.detail).toContain("San Andreas");
  });
});

describe("classifyFireSeverity with coordinates", () => {
  it("returns correct risk when point is inside a fire zone polygon", () => {
    const polygonFeatures = [
      makePolygonFeature({ HAZ_CLASS: "Very High" }, [-118.26, 34.04, -118.24, 34.06]),
    ];
    const result = classifyFireSeverity(polygonFeatures, -118.25, 34.05);
    expect(result.risk).toBe("very-high");
    expect(result.description).toContain("Very High");
  });

  it("returns none when point is outside all fire zone polygons", () => {
    const polygonFeatures = [
      makePolygonFeature({ HAZ_CLASS: "Very High" }, [-118.26, 34.04, -118.24, 34.06]),
    ];
    const result = classifyFireSeverity(polygonFeatures, -117.0, 33.0);
    expect(result.risk).toBe("none");
    expect(result.detail).toContain("nearby but do not include");
  });

  it("classifies based only on zones containing the point", () => {
    const polygonFeatures = [
      makePolygonFeature({ HAZ_CLASS: "Very High" }, [-119.0, 35.0, -118.9, 35.1]),
      makePolygonFeature({ HAZ_CLASS: "Moderate" }, [-118.26, 34.04, -118.24, 34.06]),
    ];
    // Point is inside the Moderate zone, not the Very High zone
    const result = classifyFireSeverity(polygonFeatures, -118.25, 34.05);
    expect(result.risk).toBe("moderate");
  });

  it("handles MultiPolygon fire zones", () => {
    const multiPoly: GeoJSON.Feature<GeoJSON.MultiPolygon> = {
      type: "Feature",
      properties: { HAZ_CLASS: "High" },
      geometry: {
        type: "MultiPolygon",
        coordinates: [
          [[[-119.0, 35.0], [-118.9, 35.0], [-118.9, 35.1], [-119.0, 35.1], [-119.0, 35.0]]],
          [[[-118.26, 34.04], [-118.24, 34.04], [-118.24, 34.06], [-118.26, 34.06], [-118.26, 34.04]]],
        ],
      },
    };
    const result = classifyFireSeverity([multiPoly], -118.25, 34.05);
    expect(result.risk).toBe("high");
  });
});
