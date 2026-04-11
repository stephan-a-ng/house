"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import buffer from "@turf/buffer";
import union from "@turf/union";
import { HazardResult } from "@/lib/types";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

const BAY_AREA_CENTER: [number, number] = [-122.27, 37.87];
const BAY_AREA_ZOOM = 13;
const FAULT_SOURCE_IDS = new Set(["faults"]);
const FAULT_BUFFER_INNER_MILES = 0.1;
const FAULT_BUFFER_OUTER_MILES = 0.2;
const FAULT_BUFFER_COLOR = "#7c3aed"; // purple
const FAULT_RETROFIT_COLOR = "#a78bfa"; // lighter purple

const ROAD_SOURCE_IDS = new Set(["major-roads"]);
const FREEWAY_BUFFER_MILES = 0.25;
const ARTERIAL_BUFFER_MILES = 0.15;
const FREEWAY_BUFFER_COLOR = "#475569"; // darker slate
const ARTERIAL_BUFFER_COLOR = "#94a3b8"; // lighter slate
const FREEWAY_TYPES = new Set(["motorway", "motorway_link", "trunk", "trunk_link"]);
const ARTERIAL_TYPES = new Set(["primary", "secondary"]); // includes collector roads

export interface MapPin {
  id: string;
  lat: number;
  lon: number;
  address: string;
  active: boolean;
  pinColor?: "red" | "yellow" | "green";
}

function addHoverListeners(marker: mapboxgl.Marker) {
  const el = marker.getElement();
  el.addEventListener("mouseenter", () => marker.togglePopup());
  el.addEventListener("mouseleave", () => marker.togglePopup());
}

function addClickListener(
  marker: mapboxgl.Marker,
  pinId: string,
  callbackRef: React.RefObject<((id: string) => void) | undefined>
) {
  const el = marker.getElement();
  el.style.cursor = "pointer";
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    callbackRef.current?.(pinId);
  });
}

export default function Map({
  pins,
  results,
  visibleLayers,
  onPinClick,
}: {
  pins: MapPin[];
  results: HazardResult[];
  visibleLayers: Set<string>;
  onPinClick?: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<globalThis.Map<string, mapboxgl.Marker>>(new globalThis.Map());
  const popupRef = useRef<mapboxgl.Popup | null>(null);
  const onPinClickRef = useRef(onPinClick);
  onPinClickRef.current = onPinClick;

  const [isDark, setIsDark] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false
  );

  // Listen for dark mode changes
  useEffect(() => {
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, []);

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: `mapbox://styles/mapbox/${isDark ? "dark" : "light"}-v11`,
      center: BAY_AREA_CENTER,
      zoom: BAY_AREA_ZOOM,
    });

    const navPosition = "bottom-right";
    map.addControl(new mapboxgl.NavigationControl(), navPosition);
    map.addControl(
      new mapboxgl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: false,
      }),
      navPosition
    );
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch basemap on dark mode change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const newStyle = `mapbox://styles/mapbox/${isDark ? "dark" : "light"}-v11`;
    map.setStyle(newStyle);
    map.once("style.load", () => {
      updateLayers();
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark]);

  // Sync markers with pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const currentIds = new Set(pins.map((p) => p.id));
    const existingMarkers = markersRef.current;

    // Remove stale markers
    for (const [id, marker] of existingMarkers) {
      if (!currentIds.has(id)) {
        marker.remove();
        existingMarkers.delete(id);
      }
    }

    let activePin: MapPin | undefined;

    // Add or update markers
    for (const pin of pins) {
      const existing = existingMarkers.get(pin.id);
      const color = pin.active
        ? "#1d4ed8"
        : pin.pinColor === "red"
        ? "#dc2626"
        : pin.pinColor === "yellow"
        ? "#ca8a04"
        : pin.pinColor === "green"
        ? "#16a34a"
        : "#6b7280";

      if (existing) {
        existing.setLngLat([pin.lon, pin.lat]);
        existing.getElement().style.color = color;
        // Replace marker to update color (Marker doesn't support color change)
        existing.remove();
        const marker = new mapboxgl.Marker({ color })
          .setLngLat([pin.lon, pin.lat])
          .setPopup(
            new mapboxgl.Popup({ offset: 25, closeButton: false }).setText(
              pin.address
            )
          )
          .addTo(map);
        addHoverListeners(marker);
        addClickListener(marker, pin.id, onPinClickRef);
        existingMarkers.set(pin.id, marker);
      } else {
        const marker = new mapboxgl.Marker({ color })
          .setLngLat([pin.lon, pin.lat])
          .setPopup(
            new mapboxgl.Popup({ offset: 25, closeButton: false }).setText(
              pin.address
            )
          )
          .addTo(map);
        addHoverListeners(marker);
        addClickListener(marker, pin.id, onPinClickRef);
        existingMarkers.set(pin.id, marker);
      }

      if (pin.active) activePin = pin;
    }

    // Fly to active pin
    if (activePin) {
      map.flyTo({
        center: [activePin.lon, activePin.lat],
        zoom: 14,
        duration: 1500,
      });
    }
  }, [pins]);

  // Manage hazard layers
  const updateLayers = useCallback(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    // Collect all visible fault features, buffer + union into merged polygons
    const faultBufferSourceId = "hazard-fault-buffer";
    const faultBufferFillId = "hazard-fault-buffer-fill";
    const faultRetrofitSourceId = "hazard-fault-retrofit";
    const faultRetrofitFillId = "hazard-fault-retrofit-fill";
    const allFaultFeatures: GeoJSON.Feature[] = [];
    for (const result of results) {
      if (
        FAULT_SOURCE_IDS.has(result.id) &&
        visibleLayers.has(result.id) &&
        result.geojson
      ) {
        allFaultFeatures.push(...result.geojson.features);
      }
    }

    if (allFaultFeatures.length > 0) {
      const fc: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: allFaultFeatures,
      };

      // Outer buffer (0.2mi) — "needs retrofit" zone, rendered first (behind)
      const outerBuffered = buffer(fc, FAULT_BUFFER_OUTER_MILES, { units: "miles" });
      if (outerBuffered && outerBuffered.features.length > 0) {
        const outerMerged = union(outerBuffered);
        if (outerMerged) {
          const outerFc: GeoJSON.FeatureCollection = {
            type: "FeatureCollection",
            features: [outerMerged],
          };
          const existingOuter = map.getSource(faultRetrofitSourceId) as mapboxgl.GeoJSONSource | undefined;
          if (existingOuter) {
            existingOuter.setData(outerFc);
          } else {
            map.addSource(faultRetrofitSourceId, { type: "geojson", data: outerFc });
          }
          if (!map.getLayer(faultRetrofitFillId)) {
            map.addLayer({
              id: faultRetrofitFillId,
              type: "fill",
              source: faultRetrofitSourceId,
              paint: {
                "fill-color": FAULT_RETROFIT_COLOR,
                "fill-opacity": 0.15,
              },
            });
          }
          map.setLayoutProperty(faultRetrofitFillId, "visibility", "visible");
        }
      }

      // Inner buffer (0.1mi) — fault proximity zone, rendered on top
      const innerBuffered = buffer(fc, FAULT_BUFFER_INNER_MILES, { units: "miles" });
      if (innerBuffered && innerBuffered.features.length > 0) {
        const innerMerged = union(innerBuffered);
        if (innerMerged) {
          const innerFc: GeoJSON.FeatureCollection = {
            type: "FeatureCollection",
            features: [innerMerged],
          };
          const existingInner = map.getSource(faultBufferSourceId) as mapboxgl.GeoJSONSource | undefined;
          if (existingInner) {
            existingInner.setData(innerFc);
          } else {
            map.addSource(faultBufferSourceId, { type: "geojson", data: innerFc });
          }
          if (!map.getLayer(faultBufferFillId)) {
            map.addLayer({
              id: faultBufferFillId,
              type: "fill",
              source: faultBufferSourceId,
              paint: {
                "fill-color": FAULT_BUFFER_COLOR,
                "fill-opacity": 0.2,
              },
            });
          }
          map.setLayoutProperty(faultBufferFillId, "visibility", "visible");
        }
      }
    } else {
      if (map.getLayer(faultBufferFillId)) {
        map.setLayoutProperty(faultBufferFillId, "visibility", "none");
      }
      if (map.getLayer(faultRetrofitFillId)) {
        map.setLayoutProperty(faultRetrofitFillId, "visibility", "none");
      }
    }

    // Road buffer rendering (two-tier: freeway 0.25mi, arterial 0.15mi)
    const freewayBufferSourceId = "hazard-road-freeway-buffer";
    const freewayBufferFillId = "hazard-road-freeway-buffer-fill";
    const arterialBufferSourceId = "hazard-road-arterial-buffer";
    const arterialBufferFillId = "hazard-road-arterial-buffer-fill";

    const allRoadFeatures: GeoJSON.Feature[] = [];
    for (const result of results) {
      if (
        ROAD_SOURCE_IDS.has(result.id) &&
        visibleLayers.has(result.id) &&
        result.geojson
      ) {
        allRoadFeatures.push(...result.geojson.features);
      }
    }

    if (allRoadFeatures.length > 0) {
      const freewayFeatures = allRoadFeatures.filter((f) =>
        FREEWAY_TYPES.has(f.properties?.highway)
      );
      const arterialFeatures = allRoadFeatures.filter((f) =>
        ARTERIAL_TYPES.has(f.properties?.highway)
      );

      // Freeway buffer (0.25mi) — rendered first (behind), darker
      if (freewayFeatures.length > 0) {
        const freewayFc: GeoJSON.FeatureCollection = {
          type: "FeatureCollection",
          features: freewayFeatures,
        };
        const freewayBuffered = buffer(freewayFc, FREEWAY_BUFFER_MILES, { units: "miles" });
        if (freewayBuffered && freewayBuffered.features.length > 0) {
          const merged = union(freewayBuffered);
          if (merged) {
            const fc: GeoJSON.FeatureCollection = {
              type: "FeatureCollection",
              features: [merged],
            };
            const existing = map.getSource(freewayBufferSourceId) as mapboxgl.GeoJSONSource | undefined;
            if (existing) {
              existing.setData(fc);
            } else {
              map.addSource(freewayBufferSourceId, { type: "geojson", data: fc });
            }
            if (!map.getLayer(freewayBufferFillId)) {
              map.addLayer({
                id: freewayBufferFillId,
                type: "fill",
                source: freewayBufferSourceId,
                paint: {
                  "fill-color": FREEWAY_BUFFER_COLOR,
                  "fill-opacity": 0.15,
                },
              });
            }
            map.setLayoutProperty(freewayBufferFillId, "visibility", "visible");
          }
        }
      } else {
        if (map.getLayer(freewayBufferFillId)) {
          map.setLayoutProperty(freewayBufferFillId, "visibility", "none");
        }
      }

      // Arterial buffer (0.15mi) — rendered on top, lighter
      if (arterialFeatures.length > 0) {
        const arterialFc: GeoJSON.FeatureCollection = {
          type: "FeatureCollection",
          features: arterialFeatures,
        };
        const arterialBuffered = buffer(arterialFc, ARTERIAL_BUFFER_MILES, { units: "miles" });
        if (arterialBuffered && arterialBuffered.features.length > 0) {
          const merged = union(arterialBuffered);
          if (merged) {
            const fc: GeoJSON.FeatureCollection = {
              type: "FeatureCollection",
              features: [merged],
            };
            const existing = map.getSource(arterialBufferSourceId) as mapboxgl.GeoJSONSource | undefined;
            if (existing) {
              existing.setData(fc);
            } else {
              map.addSource(arterialBufferSourceId, { type: "geojson", data: fc });
            }
            if (!map.getLayer(arterialBufferFillId)) {
              map.addLayer({
                id: arterialBufferFillId,
                type: "fill",
                source: arterialBufferSourceId,
                paint: {
                  "fill-color": ARTERIAL_BUFFER_COLOR,
                  "fill-opacity": 0.12,
                },
              });
            }
            map.setLayoutProperty(arterialBufferFillId, "visibility", "visible");
          }
        }
      } else {
        if (map.getLayer(arterialBufferFillId)) {
          map.setLayoutProperty(arterialBufferFillId, "visibility", "none");
        }
      }
    } else {
      if (map.getLayer(freewayBufferFillId)) {
        map.setLayoutProperty(freewayBufferFillId, "visibility", "none");
      }
      if (map.getLayer(arterialBufferFillId)) {
        map.setLayoutProperty(arterialBufferFillId, "visibility", "none");
      }
    }

    for (const result of results) {
      const sourceId = `hazard-${result.id}`;
      const fillId = `hazard-fill-${result.id}`;
      const lineId = `hazard-line-${result.id}`;
      const isFault = FAULT_SOURCE_IDS.has(result.id);
      const isRoad = ROAD_SOURCE_IDS.has(result.id);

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

        // Use per-feature _color property when available (fire severity zones)
        const hasPerFeatureColor = result.geojson?.features.some(
          (f) => f.properties?._color
        );
        const fillColor: mapboxgl.Expression | string = hasPerFeatureColor
          ? ["coalesce", ["get", "_color"], result.color]
          : result.color;
        const fillOpacity = hasPerFeatureColor ? 0.35 : 0.25;

        // Skip fill layer for faults (use buffer) and roads (use buffer)
        if (!isFault && !isRoad) {
          if (!map.getLayer(fillId)) {
            map.addLayer({
              id: fillId,
              type: "fill",
              source: sourceId,
              paint: {
                "fill-color": fillColor as string,
                "fill-opacity": fillOpacity,
              },
            });
          } else {
            map.setPaintProperty(fillId, "fill-color", fillColor);
            map.setPaintProperty(fillId, "fill-opacity", fillOpacity);
          }
          map.setLayoutProperty(fillId, "visibility", "visible");
        }

        const lineColor = isFault ? FAULT_BUFFER_COLOR : isRoad ? FREEWAY_BUFFER_COLOR : fillColor;
        const lineWidth = isFault ? 3 : isRoad ? 3 : 2;

        if (!map.getLayer(lineId)) {
          map.addLayer({
            id: lineId,
            type: "line",
            source: sourceId,
            paint: {
              "line-color": lineColor as string,
              "line-width": lineWidth,
              "line-opacity": 0.8,
            },
          });
        } else {
          map.setPaintProperty(lineId, "line-color", lineColor);
          map.setPaintProperty(lineId, "line-width", lineWidth);
        }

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

  // Click handler for hazard zone popups
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: mapboxgl.MapMouseEvent) => {
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }

      const fillLayerIds = results
        .filter((r) => visibleLayers.has(r.id) && r.geojson !== null)
        .map((r) => `hazard-fill-${r.id}`);
      // Include merged fault buffer layers and road buffer layers for click detection
      fillLayerIds.push(
        "hazard-fault-buffer-fill",
        "hazard-fault-retrofit-fill",
        "hazard-road-freeway-buffer-fill",
        "hazard-road-arterial-buffer-fill"
      );

      const existingLayers = fillLayerIds.filter((id) => map.getLayer(id));
      if (existingLayers.length === 0) return;

      const features = map.queryRenderedFeatures(e.point, {
        layers: existingLayers,
      });
      if (features.length === 0) return;

      const hitLayerIds = [...new Set(features.map((f) => f.layer?.id).filter((id): id is string => !!id))];
      const inRetrofitOnly =
        hitLayerIds.includes("hazard-fault-retrofit-fill") &&
        !hitLayerIds.includes("hazard-fault-buffer-fill");
      const inFreewayBuffer = hitLayerIds.includes("hazard-road-freeway-buffer-fill");
      const hitResults = hitLayerIds
        .flatMap((layerId) => {
          if (
            layerId === "hazard-fault-buffer-fill" ||
            layerId === "hazard-fault-retrofit-fill"
          ) {
            return results.filter(
              (r) => FAULT_SOURCE_IDS.has(r.id) && visibleLayers.has(r.id)
            );
          }
          if (
            layerId === "hazard-road-freeway-buffer-fill" ||
            layerId === "hazard-road-arterial-buffer-fill"
          ) {
            return results.filter(
              (r) => ROAD_SOURCE_IDS.has(r.id) && visibleLayers.has(r.id)
            );
          }
          const hazardId = layerId.replace("hazard-fill-", "");
          const r = results.find((r) => r.id === hazardId);
          return r ? [r] : [];
        })
        .filter(
          (r, i, arr) => arr.findIndex((x) => x.id === r.id) === i
        );

      if (hitResults.length === 0) return;

      const riskColors: Record<string, string> = {
        "very-high": "#991b1b",
        high: "#dc2626",
        moderate: "#d97706",
        low: "#16a34a",
        none: "#6b7280",
      };

      const dark = isDark;
      const textColor = dark ? "#e5e7eb" : "inherit";
      const subtextColor = dark ? "#9ca3af" : "#6b7280";
      const detailColor = dark ? "#6b7280" : "#9ca3af";

      const retrofitBanner = inRetrofitOnly
        ? `<div style="margin-bottom:8px;padding:4px 8px;background:${dark ? "rgba(91,33,182,0.3)" : "#ede9fe"};border-radius:4px;line-height:1.4">
            <strong style="font-size:12px;color:${dark ? "#c4b5fd" : "#6d28d9"}">Needs Retrofit Zone</strong>
            <span style="color:${dark ? "#a78bfa" : "#7c3aed"};font-size:11px"> &mdash; within 0.2 mi of fault</span>
          </div>`
        : "";

      const freewayBanner = inFreewayBuffer
        ? `<div style="margin-bottom:8px;padding:4px 8px;background:${dark ? "rgba(71,85,105,0.3)" : "#f1f5f9"};border-radius:4px;line-height:1.4">
            <strong style="font-size:12px;color:${dark ? "#cbd5e1" : "#334155"}">Freeway Proximity Zone</strong>
            <span style="color:${dark ? "#94a3b8" : "#475569"};font-size:11px"> &mdash; within 0.25 mi of highway</span>
          </div>`
        : "";

      const html =
        retrofitBanner +
        freewayBanner +
        hitResults
          .map((r) => {
            const color = riskColors[r.risk] || "#6b7280";
            return `<div style="margin-bottom:8px;line-height:1.4;color:${textColor}">
              <strong style="font-size:13px">${r.name}</strong><br/>
              <span style="color:${color};font-weight:600;font-size:12px;text-transform:uppercase">${r.risk.replace("-", " ")}</span>
              <span style="color:${subtextColor};font-size:12px"> &mdash; ${r.description}</span>
              ${r.detail ? `<br/><span style="color:${detailColor};font-size:11px">${r.detail}</span>` : ""}
            </div>`;
          })
          .join("");

      popupRef.current = new mapboxgl.Popup({ maxWidth: "320px" })
        .setLngLat(e.lngLat)
        .setHTML(html)
        .addTo(map);
    };

    const setupClick = () => {
      map.on("click", handleClick);
    };

    if (map.isStyleLoaded()) {
      setupClick();
    } else {
      map.once("style.load", setupClick);
    }

    return () => {
      map.off("click", handleClick);
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
    };
  }, [results, visibleLayers, isDark]);

  return (
    <div ref={containerRef} className="h-full w-full" />
  );
}
