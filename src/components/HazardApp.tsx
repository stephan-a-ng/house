"use client";

import { useState, useCallback } from "react";
import SearchBar from "./SearchBar";
import HazardPanel from "./HazardPanel";
import HazardLegend from "./HazardLegend";
import Map from "./Map";
import { HazardResult } from "@/lib/types";

export default function HazardApp() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);
  const [matchedAddress, setMatchedAddress] = useState("");
  const [results, setResults] = useState<HazardResult[]>([]);
  const [visibleLayers, setVisibleLayers] = useState<Set<string>>(new Set());

  const handleSearch = useCallback(async (address: string) => {
    setLoading(true);
    setError(null);
    setResults([]);
    setVisibleLayers(new Set());

    try {
      // Step 1: Geocode
      const geoRes = await fetch(
        `/api/geocode?address=${encodeURIComponent(address)}`
      );
      const geoData = await geoRes.json();

      if (!geoRes.ok) {
        throw new Error(geoData.error || "Geocoding failed");
      }

      setLat(geoData.lat);
      setLon(geoData.lon);
      setMatchedAddress(geoData.matchedAddress);

      // Step 2: Query hazards
      const hazRes = await fetch(
        `/api/hazards?lon=${geoData.lon}&lat=${geoData.lat}`
      );
      const hazData = await hazRes.json();

      if (!hazRes.ok) {
        throw new Error(hazData.error || "Hazard query failed");
      }

      const hazardResults: HazardResult[] = hazData.results;
      setResults(hazardResults);

      // Auto-show layers for detected hazards
      const detected = new Set(
        hazardResults
          .filter((r) => r.risk !== "none" && r.geojson !== null)
          .map((r) => r.id)
      );
      setVisibleLayers(detected);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleToggleLayer = useCallback((id: string) => {
    setVisibleLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  return (
    <div className="flex h-screen flex-col md:flex-row">
      {/* Sidebar */}
      <div className="w-full md:w-96 shrink-0 flex flex-col border-r border-gray-200 bg-gray-50 overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-white">
          <h1 className="text-lg font-bold text-gray-900 mb-1">
            California Hazard Checker
          </h1>
          <p className="text-xs text-gray-500 mb-3">
            Check if a property is in earthquake, fire, or flood hazard zones
          </p>
          <SearchBar onSearch={handleSearch} loading={loading} />
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <svg
                className="h-8 w-8 animate-spin mb-3"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              <p className="text-sm">Checking hazard zones…</p>
            </div>
          )}

          {!loading && !error && results.length === 0 && !matchedAddress && (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400 text-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="h-10 w-10 mb-3"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 0115 0z"
                />
              </svg>
              <p className="text-sm font-medium">Enter an address to start</p>
              <p className="text-xs mt-1">
                Try &quot;100 Main St, Hayward, CA 94541&quot;
              </p>
            </div>
          )}

          {!loading && results.length > 0 && (
            <HazardPanel
              results={results}
              visibleLayers={visibleLayers}
              onToggleLayer={handleToggleLayer}
              matchedAddress={matchedAddress}
            />
          )}
        </div>
      </div>

      {/* Map */}
      <div className="relative flex-1 min-h-[50vh]">
        <Map
          lat={lat}
          lon={lon}
          results={results}
          visibleLayers={visibleLayers}
        />
        <HazardLegend results={results} visibleLayers={visibleLayers} />
      </div>
    </div>
  );
}
