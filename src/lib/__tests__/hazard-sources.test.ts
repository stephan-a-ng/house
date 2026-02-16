import { describe, it, expect } from "vitest";
import {
  classifyFaultDistance,
  classifyCGSFaults,
  classifyLandslide,
  classifyFireSeverity,
  classifyFireThreat,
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
  fireThreatFeatures,
  fireThreatLowFeatures,
  floodHighFeatures,
  floodModerateFeatures,
  emptyFeatures,
  makeFeature,
} from "../__fixtures__/arcgis-responses";

describe("classifyFaultDistance", () => {
  it("returns none for empty features", () => {
    const result = classifyFaultDistance(emptyFeatures);
    expect(result.risk).toBe("none");
  });

  it("returns high for features with fault names", () => {
    const result = classifyFaultDistance(faultFeatures);
    expect(result.risk).toBe("high");
    expect(result.description).toContain("San Andreas");
  });
});

describe("classifyCGSFaults", () => {
  it("returns none for empty features", () => {
    const result = classifyCGSFaults(emptyFeatures);
    expect(result.risk).toBe("none");
  });

  it("returns very-high for historically active faults", () => {
    const result = classifyCGSFaults(cgsFaultFeatures);
    expect(result.risk).toBe("very-high");
    expect(result.description).toContain("historically active");
  });

  it("returns high for non-historic faults", () => {
    const result = classifyCGSFaults(cgsFaultFeaturesNoHistoric);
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
    expect(result.detail).toContain("3");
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

describe("classifyFireThreat", () => {
  it("returns none for empty features", () => {
    const result = classifyFireThreat(emptyFeatures);
    expect(result.risk).toBe("none");
  });

  it("returns low for threat level 1", () => {
    const result = classifyFireThreat(fireThreatLowFeatures);
    expect(result.risk).toBe("low");
  });

  it("returns very-high for threat level 4", () => {
    const result = classifyFireThreat(fireThreatFeatures);
    expect(result.risk).toBe("very-high");
  });

  it("returns moderate for threat level 2", () => {
    const features = [makeFeature({ THREAT: "2" })];
    const result = classifyFireThreat(features);
    expect(result.risk).toBe("moderate");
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
