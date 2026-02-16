export type RiskLevel = "none" | "low" | "moderate" | "high" | "very-high";

export type HazardCategory = "seismic" | "fire" | "flood";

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
  color: string;
  queryType: "point" | "buffer" | "envelope" | "identify";
  bufferMeters?: number;
  extractRisk: (features: GeoJSON.Feature[]) => {
    risk: RiskLevel;
    description: string;
    detail: string;
  };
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
