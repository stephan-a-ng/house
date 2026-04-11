import { HazardSourceConfig, RiskLevel } from "./types";
import pointToLineDistance from "@turf/point-to-line-distance";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";

function getFaultName(f: GeoJSON.Feature): string {
  const candidates = [
    f.properties?.FLT_NAME,
    f.properties?.ZN_NAME,
    f.properties?.Name,
    f.properties?.FAULT_NAME,
    f.properties?.fault_name,
    f.properties?.FaultName,
    f.properties?.NAME,
  ];
  for (const name of candidates) {
    if (name && String(name).toLowerCase() !== "unnamed") return String(name);
  }
  return "Unknown fault";
}

function fallbackClassifyFaults(
  features: GeoJSON.Feature[],
  names: string[]
): { risk: RiskLevel; description: string; detail: string } {
  const hasHistoric = features.some((f) => {
    const age = String(
      f.properties?.AGE_GROUP || f.properties?.age_group || f.properties?.FLT_AGE || ""
    ).toLowerCase();
    return age.includes("historic") || age.includes("holocene") || age === "his" || age === "hol";
  });
  return {
    risk: hasHistoric ? "very-high" : "high",
    description: hasHistoric
      ? "Near historically active fault"
      : "Near Quaternary-age fault",
    detail: `Faults: ${names.join(", ")}`,
  };
}

export function classifyFaults(
  features: GeoJSON.Feature[],
  lon?: number,
  lat?: number
): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return {
      risk: "none",
      description: "No mapped faults nearby",
      detail: "",
    };
  }

  const names = features
    .map(getFaultName)
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 5);

  if (lon === undefined || lat === undefined) {
    return fallbackClassifyFaults(features, names);
  }

  const point: GeoJSON.Feature<GeoJSON.Point> = {
    type: "Feature",
    properties: {},
    geometry: { type: "Point", coordinates: [lon, lat] },
  };

  let minDistMiles = Infinity;
  let closestFaultName = names[0] || "Unknown fault";

  for (const f of features) {
    if (!f.geometry) continue;

    if (f.geometry.type === "LineString") {
      const dist = pointToLineDistance(
        point,
        f as GeoJSON.Feature<GeoJSON.LineString>,
        { units: "miles" }
      );
      if (dist < minDistMiles) {
        minDistMiles = dist;
        closestFaultName = getFaultName(f);
      }
    } else if (f.geometry.type === "MultiLineString") {
      const multi = f.geometry as GeoJSON.MultiLineString;
      for (const coords of multi.coordinates) {
        const line: GeoJSON.Feature<GeoJSON.LineString> = {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: coords },
        };
        const dist = pointToLineDistance(point, line, { units: "miles" });
        if (dist < minDistMiles) {
          minDistMiles = dist;
          closestFaultName = getFaultName(f);
        }
      }
    }
  }

  // No line geometries found - fall back to presence-based
  if (minDistMiles === Infinity) {
    return fallbackClassifyFaults(features, names);
  }

  const distStr =
    minDistMiles < 0.1 ? "< 0.1" : minDistMiles.toFixed(1);

  if (minDistMiles < 0.1) {
    return {
      risk: "very-high",
      description: `High risk of shearing — ${closestFaultName}`,
      detail: `~${distStr} mi from fault trace`,
    };
  }
  if (minDistMiles < 0.2) {
    return {
      risk: "high",
      description: `Seismic retrofit likely required — ${closestFaultName}`,
      detail: `~${distStr} mi from fault trace`,
    };
  }
  if (minDistMiles < 1.0) {
    return {
      risk: "moderate",
      description: `~${distStr} mi from ${closestFaultName}`,
      detail: "",
    };
  }
  return {
    risk: "low",
    description: `~${distStr} mi from ${closestFaultName}`,
    detail: "",
  };
}

export function classifyLandslide(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return { risk: "none", description: "No landslide data available", detail: "" };
  }
  // Pixel values from the raster: 0 = unmapped/low, III(3) through X(10) = increasing susceptibility
  const pixelValues = features
    .map((f) => {
      const v = f.properties?.pixelValue
        ?? f.properties?.Pixel_Value
        ?? f.properties?.["Raster.Value"]
        ?? f.properties?.["UniqueValue.Pixel Value"]
        ?? "0";
      return parseInt(String(v), 10);
    })
    .filter((v) => !isNaN(v));
  const maxVal = Math.max(0, ...pixelValues);

  if (maxVal <= 0) {
    return {
      risk: "none",
      description: "Low risk of landslides",
      detail: "",
    };
  }
  if (maxVal <= 4) {
    return {
      risk: "low",
      description: "Low risk of landslides",
      detail: "",
    };
  }
  if (maxVal <= 6) {
    return {
      risk: "moderate",
      description: "Moderate risk of landslides",
      detail: "",
    };
  }
  if (maxVal <= 8) {
    return {
      risk: "high",
      description: "High risk of landslides",
      detail: "",
    };
  }
  return {
    risk: "very-high",
    description: "Very high risk of landslides",
    detail: "",
  };
}

export function classifyFireSeverity(
  features: GeoJSON.Feature[],
  lon?: number,
  lat?: number
): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return {
      risk: "none",
      description: "Not in a fire hazard severity zone",
      detail: "",
    };
  }

  // When coordinates are provided, filter to only zones containing the point
  let effectiveFeatures = features;
  if (lon !== undefined && lat !== undefined) {
    const point: GeoJSON.Feature<GeoJSON.Point> = {
      type: "Feature",
      properties: {},
      geometry: { type: "Point", coordinates: [lon, lat] },
    };

    effectiveFeatures = features.filter((f) => {
      if (!f.geometry) return false;
      if (f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon") {
        return booleanPointInPolygon(
          point,
          f as GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>
        );
      }
      return false;
    });

    if (effectiveFeatures.length === 0) {
      return {
        risk: "none",
        description: "Not in a fire hazard severity zone",
        detail: "Fire zones exist nearby but do not include this address",
      };
    }
  }

  const severities = effectiveFeatures.map(
    (f) =>
      f.properties?.HAZ_CLASS ||
      f.properties?.FHSZ ||
      f.properties?.FHSZ_Description ||
      f.properties?.SRA22_2 ||
      f.properties?.LRA22_2 ||
      f.properties?.HAZ_CODE ||
      ""
  );
  const riskOrder: RiskLevel[] = ["low", "moderate", "high", "very-high"];
  let maxSeverity: RiskLevel = "low";
  for (const s of severities) {
    const str = String(s).toUpperCase();
    let level: RiskLevel = "low";
    if (str.includes("VERY HIGH") || str === "3" || str === "VHFHSZ") {
      level = "very-high";
    } else if (str.includes("HIGH") || str === "2" || str === "HFHSZ") {
      level = "high";
    } else if (str.includes("MODERATE") || str === "1" || str === "MFHSZ") {
      level = "moderate";
    }
    if (riskOrder.indexOf(level) > riskOrder.indexOf(maxSeverity)) {
      maxSeverity = level;
    }
  }

  const labels: Record<RiskLevel, string> = {
    none: "",
    low: "Low",
    moderate: "Moderate",
    high: "High",
    "very-high": "Very High",
  };

  // Treat "low" fire severity as effectively no risk
  if (maxSeverity === "low") {
    return {
      risk: "none",
      description: "Not in a significant fire hazard zone",
      detail: "",
    };
  }

  return {
    risk: maxSeverity,
    description: `${labels[maxSeverity]} Fire Hazard Severity Zone`,
    detail: `${effectiveFeatures.length} zone(s) identified at this location`,
  };
}

export function classifyFireThreat(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return {
      risk: "none",
      description: "No fire threat data available",
      detail: "",
    };
  }
  // FireThreat raster: pixelValue or THREAT field, 1-5 scale
  const threats = features
    .map((f) => {
      const v =
        f.properties?.pixelValue ?? f.properties?.THREAT ?? "0";
      return parseInt(String(v), 10);
    })
    .filter((v) => !isNaN(v));
  const maxThreat = Math.max(0, ...threats);

  if (maxThreat <= 1) {
    return { risk: "low", description: "Low fire threat", detail: `Threat level: ${maxThreat}/5` };
  }
  if (maxThreat <= 2) {
    return { risk: "moderate", description: "Moderate fire threat", detail: `Threat level: ${maxThreat}/5` };
  }
  if (maxThreat <= 3) {
    return { risk: "high", description: "High fire threat", detail: `Threat level: ${maxThreat}/5` };
  }
  return {
    risk: "very-high",
    description: "Very high fire threat",
    detail: `Threat level: ${maxThreat}/5`,
  };
}

export const LIQ_TO_RISK: Record<string, RiskLevel> = {
  VH: "very-high",
  H: "high",
  M: "moderate",
  L: "low",
  VL: "none",
};

const LIQ_LABELS: Record<string, string> = {
  VH: "Very High",
  H: "High",
  M: "Moderate",
  L: "Low",
  VL: "Very Low",
};

const RISK_ORDER: RiskLevel[] = ["none", "low", "moderate", "high", "very-high"];

export function classifyLiquefaction(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return { risk: "none", description: "Not in a mapped liquefaction zone", detail: "" };
  }

  // If no features have a LIQ field, fall back to legacy binary classification
  if (!features.some((f) => f.properties?.LIQ)) {
    return {
      risk: "high",
      description: "In a liquefaction zone",
      detail: `${features.length} liquefaction zone(s) at this location`,
    };
  }

  let maxRisk: RiskLevel = "none";
  let maxLiq = "";
  for (const f of features) {
    const liq = String(f.properties?.LIQ ?? "");
    const risk = LIQ_TO_RISK[liq] ?? "high";
    if (RISK_ORDER.indexOf(risk) > RISK_ORDER.indexOf(maxRisk)) {
      maxRisk = risk;
      maxLiq = liq;
    }
  }

  const label = LIQ_LABELS[maxLiq] || "Very Low";
  return {
    risk: maxRisk,
    description: `${label} liquefaction susceptibility`,
    detail: `${features.length} liquefaction zone(s) at this location`,
  };
}

export function classifyFlood(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return { risk: "none", description: "Not in a mapped flood zone", detail: "" };
  }
  const zones = features.map(
    (f) =>
      f.properties?.ZONE_SUBTY ||
      f.properties?.FLD_ZONE ||
      f.properties?.FLOOD_ZONE ||
      f.properties?.DFIRM_ID ||
      "Flood zone"
  );
  const zoneDetail = `Zone(s): ${[...new Set(zones)].join(", ")}`;

  const hasHighRisk = zones.some((z) => {
    const s = String(z).toUpperCase();
    return (
      s.includes("100") ||
      s === "A" ||
      s === "AE" ||
      s === "AH" ||
      s === "AO" ||
      s === "V" ||
      s === "VE"
    );
  });

  if (hasHighRisk) {
    return {
      risk: "high",
      description: "Within 100-year flood zone",
      detail: zoneDetail,
    };
  }

  // Check if all zones are minimal risk (Zone X unshaded, "AREA OF MINIMAL FLOOD HAZARD", etc.)
  const allMinimal = zones.every((z) => {
    const s = String(z).toUpperCase();
    return (
      s.includes("MINIMAL") ||
      s === "X" ||
      s === "AREA OF MINIMAL FLOOD HAZARD"
    );
  });

  if (allMinimal) {
    return {
      risk: "none",
      description: "Minimal flood hazard (Zone X)",
      detail: zoneDetail,
    };
  }

  return {
    risk: "moderate",
    description: "Within 500-year flood zone",
    detail: zoneDetail,
  };
}

export function classifyLandslideZones(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return { risk: "none", description: "Not in an earthquake landslide zone", detail: "" };
  }
  return {
    risk: "high",
    description: "Earthquakes may trigger landslides here",
    detail: "",
  };
}

export const LIQUEFACTION_COLOR_BY_RISK: Record<string, string> = {
  "very-high": "#dc2626",
  high: "#f97316",
  moderate: "#eab308",
  low: "#22c55e",
  none: "#86efac",
};

export const LIQUEFACTION_CONFIG = {
  id: "liquefaction",
  name: "Liquefaction Zones",
  category: "seismic" as const,
  color: "#f87171",
  colorByRisk: LIQUEFACTION_COLOR_BY_RISK,
};

export const LANDSLIDE_ZONES_CONFIG = {
  id: "landslide-zones",
  name: "Earthquake Landslide Risk",
  category: "seismic" as const,
  color: "#dc2626",
};

export const HAZARD_SOURCES: HazardSourceConfig[] = [
  // === SEISMIC ===
  {
    id: "faults",
    name: "Fault Zones",
    category: "seismic",
    url: "https://gis.conservation.ca.gov/server/rest/services/CGS/FAM_QFaults/MapServer/0/query",
    color: "#7c3aed",
    queryType: "envelope",
    bufferMeters: 5000,
    extractRisk: classifyFaults,
  },
  {
    id: "landslide",
    name: "Landslide Risk",
    category: "seismic",
    url: "https://gis.conservation.ca.gov/server/rest/services/CGS/MS58_LandslideSusceptibility_Classes/MapServer/0/query",
    color: "#b91c1c",
    queryType: "identify",
    extractRisk: classifyLandslide,
  },
  // === FIRE ===
  {
    id: "fire-fhsz",
    name: "Fire Hazard Severity Zones",
    category: "fire",
    url: "https://services1.arcgis.com/jUJYIo9tSA7EHvfZ/arcgis/rest/services/FHSZSRA_23_3/FeatureServer/0/query",
    urls: [
      "https://services1.arcgis.com/jUJYIo9tSA7EHvfZ/arcgis/rest/services/FHSZSRA_23_3/FeatureServer/0/query",
      "https://services1.arcgis.com/jUJYIo9tSA7EHvfZ/arcgis/rest/services/FHSALRA25_v1_All/FeatureServer/0/query",
    ],
    color: "#eab308",
    colorByRisk: {
      "very-high": "#dc2626",
      high: "#f97316",
    },
    queryType: "envelope",
    bufferMeters: 5000,
    extractRisk: classifyFireSeverity,
  },
  // === FLOOD ===
  {
    id: "flood-100yr",
    name: "CA Flood (100-year)",
    category: "flood",
    url: "https://services.gis.ca.gov/arcgis/rest/services/InlandWaters/Flood_Risk_State/MapServer/0/query",
    color: "#2563eb",
    queryType: "point",
    extractRisk: classifyFlood,
  },
  {
    id: "flood-200yr",
    name: "CA Flood (200-year)",
    category: "flood",
    url: "https://services.gis.ca.gov/arcgis/rest/services/InlandWaters/Flood_Risk_State/MapServer/1/query",
    color: "#3b82f6",
    queryType: "point",
    extractRisk: classifyFlood,
  },
  {
    id: "flood-fema",
    name: "FEMA Flood Zones",
    category: "flood",
    url: "https://msc.fema.gov/arcgis/rest/services/NFHL_Print/NFHLQuery/MapServer/28/query",
    color: "#1d4ed8",
    queryType: "point",
    format: "json",
    extractRisk: classifyFlood,
  },
];
