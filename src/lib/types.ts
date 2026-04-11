export type RiskLevel = "none" | "low" | "moderate" | "high" | "very-high";

export type HazardCategory = "seismic" | "fire" | "flood" | "proximity";

export interface GeocodedAddress {
  lat: number;
  lon: number;
  matchedAddress: string;
}

export interface HazardResult {
  id: string;
  name: string;
  category: HazardCategory;
  risk: RiskLevel;
  description: string;
  detail: string;
  color: string;
  geojson: GeoJSON.FeatureCollection | null;
  error?: string;
}

export interface HazardSourceConfig {
  id: string;
  name: string;
  category: HazardCategory;
  url: string;
  urls?: string[];
  color: string;
  colorByRisk?: Partial<Record<RiskLevel, string>>;
  queryType: "point" | "buffer" | "envelope" | "identify";
  bufferMeters?: number;
  format?: "geojson" | "json";
  extractRisk: (features: GeoJSON.Feature[], lon?: number, lat?: number) => {
    risk: RiskLevel;
    description: string;
    detail: string;
  };
}

export interface HistoryEntry {
  address: string;
  lat: number;
  lon: number;
  timestamp: number;
  hazardCount: number;
}

export type PipelineStage =
  | "todo"
  | "hazard-inspection"
  | "remote-inspection"
  | "disclosure-request"
  | "disclosure-review"
  | "house-tour"
  | "patricia-tour"
  | "manual-disclosure-review"
  | "submit-offer";

export interface TrackedHouse {
  id: string;
  address: string;
  lat: number;
  lon: number;
  stage: PipelineStage;
  archived: boolean;
  addedAt: number;
  updatedAt: number;
  pinColor?: "red" | "yellow" | "green";
  hazardResults?: HazardResult[];
}

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

export interface GeocodeResponse {
  lat: number;
  lon: number;
  matchedAddress: string;
}

export interface HazardsResponse {
  results: HazardResult[];
  lat: number;
  lon: number;
}
