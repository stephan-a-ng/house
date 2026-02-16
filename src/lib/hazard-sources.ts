import { HazardSourceConfig, RiskLevel } from "./types";

export function classifyFaultDistance(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return {
      risk: "none",
      description: "No faults within 5 km",
      detail: "",
    };
  }
  const names = features
    .map(
      (f) =>
        f.properties?.fault_name ||
        f.properties?.FaultName ||
        f.properties?.NAME ||
        "Unknown fault"
    )
    .filter((v, i, a) => a.indexOf(v) === i);
  return {
    risk: "high",
    description: `Near ${names.join(", ")}`,
    detail: `${features.length} fault segment(s) within 5 km buffer`,
  };
}

export function classifyCGSFaults(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return {
      risk: "none",
      description: "No mapped fault activity nearby",
      detail: "",
    };
  }
  const names = features
    .map(
      (f) =>
        f.properties?.Name ||
        f.properties?.FAULT_NAME ||
        f.properties?.fault_name ||
        "Unknown fault"
    )
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 5);
  const hasHistoric = features.some((f) => {
    const age = String(
      f.properties?.AGE_GROUP || f.properties?.age_group || ""
    ).toLowerCase();
    return age.includes("historic") || age.includes("holocene");
  });
  return {
    risk: hasHistoric ? "very-high" : "high",
    description: hasHistoric
      ? "Near historically active fault"
      : "Near Quaternary-age fault",
    detail: `Faults: ${names.join(", ")}`,
  };
}

export function classifyLandslide(features: GeoJSON.Feature[]): {
  risk: RiskLevel;
  description: string;
  detail: string;
} {
  if (features.length === 0) {
    return { risk: "none", description: "No landslide susceptibility data", detail: "" };
  }
  // Pixel values from the raster: 0 = unmapped/low, III(3) through X(10) = increasing susceptibility
  const pixelValues = features
    .map((f) => {
      const v = f.properties?.pixelValue ?? f.properties?.Pixel_Value ?? "0";
      return parseInt(String(v), 10);
    })
    .filter((v) => !isNaN(v));
  const maxVal = Math.max(0, ...pixelValues);

  if (maxVal <= 0) {
    return {
      risk: "none",
      description: "Low landslide susceptibility",
      detail: "",
    };
  }
  if (maxVal <= 4) {
    return {
      risk: "low",
      description: "Low landslide susceptibility",
      detail: `Susceptibility class: ${maxVal}`,
    };
  }
  if (maxVal <= 6) {
    return {
      risk: "moderate",
      description: "Moderate landslide susceptibility",
      detail: `Susceptibility class: ${maxVal}`,
    };
  }
  if (maxVal <= 8) {
    return {
      risk: "high",
      description: "High landslide susceptibility",
      detail: `Susceptibility class: ${maxVal}`,
    };
  }
  return {
    risk: "very-high",
    description: "Very high landslide susceptibility",
    detail: `Susceptibility class: ${maxVal}`,
  };
}

export function classifyFireSeverity(features: GeoJSON.Feature[]): {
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
  const severities = features.map(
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

  return {
    risk: maxSeverity,
    description: `${labels[maxSeverity]} Fire Hazard Severity Zone`,
    detail: `${features.length} zone(s) identified at this location`,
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

export const HAZARD_SOURCES: HazardSourceConfig[] = [
  // === SEISMIC ===
  {
    id: "usgs-faults",
    name: "USGS Quaternary Faults",
    category: "seismic",
    url: "https://earthquake.usgs.gov/arcgis/rest/services/haz/Qfaults/MapServer/4/query",
    color: "#dc2626",
    queryType: "buffer",
    bufferMeters: 5000,
    extractRisk: classifyFaultDistance,
  },
  {
    id: "cgs-faults",
    name: "CGS Fault Activity Map",
    category: "seismic",
    url: "https://gis.conservation.ca.gov/server/rest/services/CGS/FAM_QFaults/MapServer/0/query",
    color: "#ef4444",
    queryType: "envelope",
    bufferMeters: 5000,
    extractRisk: classifyCGSFaults,
  },
  {
    id: "landslide",
    name: "Landslide Susceptibility",
    category: "seismic",
    url: "https://gis.conservation.ca.gov/server/rest/services/CGS/MS58_LandslideSusceptibility_Classes/MapServer/0/query",
    color: "#ea580c",
    queryType: "identify",
    extractRisk: classifyLandslide,
  },
  // === FIRE ===
  {
    id: "fire-sra",
    name: "Fire Severity (SRA)",
    category: "fire",
    url: "https://services.gis.ca.gov/arcgis/rest/services/Environment/Fire_Severity_Zones/MapServer/0/query",
    color: "#ea580c",
    queryType: "point",
    extractRisk: classifyFireSeverity,
  },
  {
    id: "fire-lra",
    name: "Fire Severity (LRA)",
    category: "fire",
    url: "https://services.gis.ca.gov/arcgis/rest/services/Environment/Fire_Severity_Zones/MapServer/1/query",
    color: "#dc2626",
    queryType: "point",
    extractRisk: classifyFireSeverity,
  },
  {
    id: "fire-fhsz-2024",
    name: "FHSZ 2024",
    category: "fire",
    url: "https://services1.arcgis.com/jUJYIo9tSA7EHvfZ/arcgis/rest/services/fhsz24_5/FeatureServer/0/query",
    color: "#b91c1c",
    queryType: "point",
    extractRisk: classifyFireSeverity,
  },
  {
    id: "fire-threat",
    name: "CAL FIRE Threat",
    category: "fire",
    url: "https://egis.fire.ca.gov/arcgis/rest/services/FRAP/FireThreat/MapServer/0/query",
    color: "#f97316",
    queryType: "identify",
    extractRisk: classifyFireThreat,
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
    extractRisk: classifyFlood,
  },
];
