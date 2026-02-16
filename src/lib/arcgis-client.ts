import { HazardSourceConfig, HazardResult } from "./types";
import { createLogger } from "./logger";

const log = createLogger("arcgis-client");

const QUERY_TIMEOUT = 12000;

function buildQueryParams(
  source: HazardSourceConfig,
  lon: number,
  lat: number
): URLSearchParams {
  const params: Record<string, string> = {
    f: "geojson",
    outFields: "*",
    returnGeometry: "true",
    inSR: "4326",
    outSR: "4326",
  };

  if (source.queryType === "buffer") {
    const meters = source.bufferMeters ?? 1000;
    params.geometry = `${lon},${lat}`;
    params.geometryType = "esriGeometryPoint";
    params.spatialRel = "esriSpatialRelIntersects";
    params.distance = String(meters);
    params.units = "esriSRUnit_Meter";
  } else if (source.queryType === "envelope") {
    const delta = (source.bufferMeters ?? 1000) / 111000;
    params.geometry = JSON.stringify({
      xmin: lon - delta,
      ymin: lat - delta,
      xmax: lon + delta,
      ymax: lat + delta,
      spatialReference: { wkid: 4326 },
    });
    params.geometryType = "esriGeometryEnvelope";
    params.spatialRel = "esriSpatialRelIntersects";
  } else {
    params.geometry = `${lon},${lat}`;
    params.geometryType = "esriGeometryPoint";
    params.spatialRel = "esriSpatialRelIntersects";
  }

  return new URLSearchParams(params);
}

function buildIdentifyParams(
  lon: number,
  lat: number
): URLSearchParams {
  const delta = 0.001;
  return new URLSearchParams({
    geometry: `${lon},${lat}`,
    geometryType: "esriGeometryPoint",
    sr: "4326",
    layers: "all",
    tolerance: "1",
    mapExtent: `${lon - delta},${lat - delta},${lon + delta},${lat + delta}`,
    imageDisplay: "400,400,96",
    returnGeometry: "false",
    f: "json",
  });
}

async function queryIdentifyEndpoint(
  source: HazardSourceConfig,
  lon: number,
  lat: number,
  fetchFn: typeof fetch
): Promise<HazardResult> {
  try {
    const baseUrl = source.url.replace(/\/query$/, "").replace(/\/\d+$/, "");
    const identifyUrl = `${baseUrl}/identify`;
    const params = buildIdentifyParams(lon, lat);

    const data = await log.time(`identify ${source.id}`, async () => {
      const response = await fetchFn(`${identifyUrl}?${params}`, {
        signal: AbortSignal.timeout(QUERY_TIMEOUT),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const json = await response.json();
      if (json.error) throw new Error(json.error.message || "Identify error");
      return json;
    });

    const results = data.results || [];
    const features: GeoJSON.Feature[] = results.map(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (r: any) => ({
        type: "Feature" as const,
        properties: { ...r.attributes, pixelValue: r.value },
        geometry: null,
      })
    );

    log.info(`${source.id} identify results`, { featureCount: features.length });

    const { risk, description, detail } = source.extractRisk(features);
    return {
      id: source.id,
      name: source.name,
      category: source.category,
      risk,
      description,
      detail,
      color: source.color,
      geojson: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    log.error(`${source.id} identify failed`, { error: message });
    return {
      id: source.id,
      name: source.name,
      category: source.category,
      risk: "none",
      description: "Data unavailable",
      detail: "",
      color: source.color,
      geojson: null,
      error: message,
    };
  }
}

export async function queryHazardEndpoint(
  source: HazardSourceConfig,
  lon: number,
  lat: number,
  fetchFn: typeof fetch = globalThis.fetch
): Promise<HazardResult> {
  log.debug(`Querying ${source.id}`, { queryType: source.queryType, lon, lat });

  if (source.queryType === "identify") {
    return queryIdentifyEndpoint(source, lon, lat, fetchFn);
  }

  try {
    const params = buildQueryParams(source, lon, lat);
    const url = `${source.url}?${params}`;

    const geojson = await log.time(`query ${source.id}`, async () => {
      const response = await fetchFn(url, {
        signal: AbortSignal.timeout(QUERY_TIMEOUT),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const json = await response.json();

      if (json.error) {
        throw new Error(json.error.message || "ArcGIS query error");
      }

      return json;
    });

    const features: GeoJSON.Feature[] = geojson.features || [];
    log.info(`${source.id} query results`, { featureCount: features.length });

    const { risk, description, detail } = source.extractRisk(features);

    return {
      id: source.id,
      name: source.name,
      category: source.category,
      risk,
      description,
      detail,
      color: source.color,
      geojson:
        features.length > 0
          ? { type: "FeatureCollection", features }
          : null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    log.error(`${source.id} query failed`, { error: message });
    return {
      id: source.id,
      name: source.name,
      category: source.category,
      risk: "none",
      description: "Data unavailable",
      detail: "",
      color: source.color,
      geojson: null,
      error: message,
    };
  }
}
