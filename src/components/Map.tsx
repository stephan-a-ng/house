"use client";

import { useRef, useEffect, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { HazardResult } from "@/lib/types";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

const CA_CENTER: [number, number] = [-119.5, 37.5];
const CA_ZOOM = 5.5;

export default function Map({
  lat,
  lon,
  results,
  visibleLayers,
}: {
  lat: number | null;
  lon: number | null;
  results: HazardResult[];
  visibleLayers: Set<string>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/light-v11",
      center: CA_CENTER,
      zoom: CA_ZOOM,
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Fly to location and place marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || lat === null || lon === null) return;

    map.flyTo({ center: [lon, lat], zoom: 14, duration: 1500 });

    if (markerRef.current) {
      markerRef.current.setLngLat([lon, lat]);
    } else {
      markerRef.current = new mapboxgl.Marker({ color: "#1d4ed8" })
        .setLngLat([lon, lat])
        .addTo(map);
    }
  }, [lat, lon]);

  // Manage hazard layers
  const updateLayers = useCallback(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    for (const result of results) {
      const sourceId = `hazard-${result.id}`;
      const fillId = `hazard-fill-${result.id}`;
      const lineId = `hazard-line-${result.id}`;

      const shouldShow = visibleLayers.has(result.id) && result.geojson !== null;

      if (shouldShow && result.geojson) {
        const existing = map.getSource(sourceId) as mapboxgl.GeoJSONSource | undefined;
        if (existing) {
          existing.setData(result.geojson);
        } else {
          map.addSource(sourceId, {
            type: "geojson",
            data: result.geojson,
          });
        }

        if (!map.getLayer(fillId)) {
          map.addLayer({
            id: fillId,
            type: "fill",
            source: sourceId,
            paint: {
              "fill-color": result.color,
              "fill-opacity": 0.25,
            },
          });
        }

        if (!map.getLayer(lineId)) {
          map.addLayer({
            id: lineId,
            type: "line",
            source: sourceId,
            paint: {
              "line-color": result.color,
              "line-width": 2,
              "line-opacity": 0.8,
            },
          });
        }

        map.setLayoutProperty(fillId, "visibility", "visible");
        map.setLayoutProperty(lineId, "visibility", "visible");
      } else {
        if (map.getLayer(fillId)) {
          map.setLayoutProperty(fillId, "visibility", "none");
        }
        if (map.getLayer(lineId)) {
          map.setLayoutProperty(lineId, "visibility", "none");
        }
      }
    }
  }, [results, visibleLayers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (map.isStyleLoaded()) {
      updateLayers();
    } else {
      map.once("style.load", updateLayers);
    }
  }, [updateLayers]);

  return (
    <div ref={containerRef} className="h-full w-full" />
  );
}
