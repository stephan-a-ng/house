"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import SearchBar from "./SearchBar";
import HazardPanel from "./HazardPanel";
import HazardLegend from "./HazardLegend";
import SearchHistory from "./SearchHistory";
import PipelinePanel from "./PipelinePanel";
import ImportListings from "./ImportListings";
import Map, { MapPin } from "./Map";
import { HazardResult, HistoryEntry, TrackedHouse, PipelineStage } from "@/lib/types";
import { APP_VERSION } from "@/lib/constants";
import { getHistory, addHistoryEntry, clearHistory } from "@/lib/history";
import {
  getTrackedHouses,
  addTrackedHouse,
  updateStage,
  archiveHouse,
  unarchiveHouse,
  removeHouse,
  computePinColor,
  updateHazardData,
} from "@/lib/pipeline";
type ActiveTab = "results" | "history" | "pipeline";

export default function HazardApp() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matchedAddress, setMatchedAddress] = useState("");
  const [results, setResults] = useState<HazardResult[]>([]);
  const [visibleLayers, setVisibleLayers] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<ActiveTab>("results");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [trackedHouses, setTrackedHouses] = useState<TrackedHouse[]>([]);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  // Session-level geojson cache — avoids re-fetching map layers for already-visited pins
  const geoJsonCacheRef = useRef<globalThis.Map<string, HazardResult[]>>(new globalThis.Map());

  useEffect(() => {
    setHistory(getHistory());
    const houses = getTrackedHouses();
    setTrackedHouses(houses);

    // Backfill any houses that don't yet have hazard data (e.g. added before caching was introduced)
    const unanalyzed = houses.filter((h) => !h.archived && !h.hazardResults);
    if (unanalyzed.length === 0) return;

    const BATCH_SIZE = 3;
    (async () => {
      for (let i = 0; i < unanalyzed.length; i += BATCH_SIZE) {
        const batch = unanalyzed.slice(i, i + BATCH_SIZE);
        await Promise.all(
          batch.map(async ({ id, lat, lon }) => {
            try {
              const [hazRes, roadRes] = await Promise.all([
                fetch(`/api/hazards?lon=${lon}&lat=${lat}`),
                fetch(`/api/roads?lon=${lon}&lat=${lat}`),
              ]);
              if (!hazRes.ok) return;
              const hazData = await hazRes.json();
              const hazardResults: HazardResult[] = hazData.results;
              if (roadRes.ok) {
                const roadData = await roadRes.json();
                if (roadData.result) hazardResults.push(roadData.result);
              }
              const pinColor = computePinColor(hazardResults);
              setTrackedHouses(updateHazardData(id, hazardResults, pinColor));
            } catch {
              // Skip — pin stays gray
            }
          })
        );
      }
    })();
  }, []);

  const handleSearch = useCallback(async (address: string) => {
    setLoading(true);
    setError(null);
    setResults([]);
    setVisibleLayers(new Set());
    setActiveTab("results");
    setPanelOpen(true);

    try {
      const geoRes = await fetch(
        `/api/geocode?address=${encodeURIComponent(address)}`
      );
      const geoData = await geoRes.json();

      if (!geoRes.ok) {
        throw new Error(geoData.error || "Geocoding failed");
      }

      setMatchedAddress(geoData.matchedAddress);

      const [hazRes, roadRes] = await Promise.all([
        fetch(`/api/hazards?lon=${geoData.lon}&lat=${geoData.lat}`),
        fetch(`/api/roads?lon=${geoData.lon}&lat=${geoData.lat}`),
      ]);
      const hazData = await hazRes.json();

      if (!hazRes.ok) {
        throw new Error(hazData.error || "Hazard query failed");
      }

      const hazardResults: HazardResult[] = hazData.results;

      if (roadRes.ok) {
        const roadData = await roadRes.json();
        if (roadData.result) {
          hazardResults.push(roadData.result);
        }
      }

      setResults(hazardResults);

      const detected = new Set(
        hazardResults
          .filter((r) => r.geojson !== null)
          .map((r) => r.id)
      );
      setVisibleLayers(detected);

      const hazardCount = hazardResults.filter(
        (r) => r.risk !== "none" && !r.error
      ).length;
      const updatedHistory = addHistoryEntry({
        address: geoData.matchedAddress,
        lat: geoData.lat,
        lon: geoData.lon,
        timestamp: Date.now(),
        hazardCount,
      });
      setHistory(updatedHistory);

      const updatedHouses = addTrackedHouse(
        geoData.matchedAddress,
        geoData.lat,
        geoData.lon
      );
      const tracked = updatedHouses.find(
        (h) => h.address === geoData.matchedAddress
      );
      if (tracked) {
        setActivePinId(tracked.id);
        const pinColor = computePinColor(hazardResults);
        setTrackedHouses(updateHazardData(tracked.id, hazardResults, pinColor));
        // Cache full geojson results for this session
        geoJsonCacheRef.current.set(tracked.id, hazardResults);
      } else {
        setTrackedHouses(updatedHouses);
      }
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

  const handleHistorySelect = useCallback(
    (address: string) => {
      setActiveTab("results");
      handleSearch(address);
    },
    [handleSearch]
  );

  const handleClearHistory = useCallback(() => {
    clearHistory();
    setHistory([]);
  }, []);

  const handleUpdateStage = useCallback((id: string, stage: PipelineStage) => {
    setTrackedHouses(updateStage(id, stage));
  }, []);

  const handleArchiveHouse = useCallback((id: string) => {
    setTrackedHouses(archiveHouse(id));
  }, []);

  const handleUnarchiveHouse = useCallback((id: string) => {
    setTrackedHouses(unarchiveHouse(id));
  }, []);

  const handleRemoveHouse = useCallback((id: string) => {
    setTrackedHouses(removeHouse(id));
  }, []);

  const handleImportListings = useCallback(
    async (listings: { address: string }[]) => {
      const existing = new Set(
        getTrackedHouses().map((h) => h.address.toUpperCase())
      );

      // Geocode all listings first (sequential to avoid hammering the API)
      const toAnalyze: { id: string; lat: number; lon: number }[] = [];
      let added = 0;

      for (const listing of listings) {
        try {
          const geoRes = await fetch(
            `/api/geocode?address=${encodeURIComponent(listing.address)}`
          );
          if (!geoRes.ok) continue;
          const geoData = await geoRes.json();

          if (existing.has(geoData.matchedAddress.toUpperCase())) continue;

          const updated = addTrackedHouse(
            geoData.matchedAddress,
            geoData.lat,
            geoData.lon
          );
          setTrackedHouses(updated);
          existing.add(geoData.matchedAddress.toUpperCase());
          added++;

          const tracked = updated.find(
            (h) => h.address === geoData.matchedAddress
          );
          if (tracked) {
            toAnalyze.push({ id: tracked.id, lat: geoData.lat, lon: geoData.lon });
          }
        } catch {
          // Skip failed geocodes
        }
      }

      if (added > 0) {
        setActiveTab("pipeline");
      }

      // Analyze in batches of 3 concurrently
      const BATCH_SIZE = 3;
      for (let i = 0; i < toAnalyze.length; i += BATCH_SIZE) {
        const batch = toAnalyze.slice(i, i + BATCH_SIZE);
        await Promise.all(
          batch.map(async ({ id, lat, lon }) => {
            try {
              const [hazRes, roadRes] = await Promise.all([
                fetch(`/api/hazards?lon=${lon}&lat=${lat}`),
                fetch(`/api/roads?lon=${lon}&lat=${lat}`),
              ]);
              if (!hazRes.ok) return;
              const hazData = await hazRes.json();
              const hazardResults: HazardResult[] = hazData.results;
              if (roadRes.ok) {
                const roadData = await roadRes.json();
                if (roadData.result) hazardResults.push(roadData.result);
              }
              const pinColor = computePinColor(hazardResults);
              setTrackedHouses(updateHazardData(id, hazardResults, pinColor));
            } catch {
              // Skip failed analyses — pin stays gray
            }
          })
        );
      }
    },
    []
  );

  const handlePipelineSelect = useCallback(
    (house: TrackedHouse) => {
      setActivePinId(house.id);
      handleSearch(house.address);
    },
    [handleSearch]
  );

  const handlePinClick = useCallback(
    (id: string) => {
      const house = trackedHouses.find((h) => h.id === id);
      if (!house) return;

      if (house.hazardResults) {
        // Restore panel instantly from cache (geojson stripped for storage)
        setActivePinId(house.id);
        setMatchedAddress(house.address);
        setResults(house.hazardResults);
        setVisibleLayers(new Set());
        setActiveTab("results");
        setPanelOpen(true);
        setError(null);

        // Serve map layers from session cache if available, otherwise fetch once
        const cached = geoJsonCacheRef.current.get(house.id);
        if (cached) {
          setResults(cached);
          setVisibleLayers(
            new Set(cached.filter((r) => r.geojson !== null).map((r) => r.id))
          );
        } else {
          (async () => {
            try {
              const [hazRes, roadRes] = await Promise.all([
                fetch(`/api/hazards?lon=${house.lon}&lat=${house.lat}`),
                fetch(`/api/roads?lon=${house.lon}&lat=${house.lat}`),
              ]);
              if (!hazRes.ok) return;
              const hazData = await hazRes.json();
              const full: HazardResult[] = hazData.results;
              if (roadRes.ok) {
                const roadData = await roadRes.json();
                if (roadData.result) full.push(roadData.result);
              }
              geoJsonCacheRef.current.set(house.id, full);
              setResults(full);
              setVisibleLayers(
                new Set(full.filter((r) => r.geojson !== null).map((r) => r.id))
              );
            } catch {
              // Map layers just won't render — panel data is already shown
            }
          })();
        }
      } else {
        // First time — run full analysis
        setActivePinId(house.id);
        handleSearch(house.address);
      }
    },
    [trackedHouses, handleSearch]
  );

  const pins: MapPin[] = trackedHouses
    .filter((h) => !h.archived)
    .map((h) => ({
      id: h.id,
      lat: h.lat,
      lon: h.lon,
      address: h.address,
      active: h.id === activePinId,
      pinColor: h.pinColor,
    }));

  /* Shared panel content */
  const panelContent = (
    <>
      {/* Tab switcher */}
      <div className="flex border-b border-gray-200 dark:border-gray-700 shrink-0">
        <button
          onClick={() => setActiveTab("results")}
          className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "results"
              ? "text-gray-900 dark:text-gray-100 border-b-2 border-gray-900 dark:border-gray-100"
              : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
          }`}
        >
          Results
        </button>
        <button
          onClick={() => setActiveTab("pipeline")}
          className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "pipeline"
              ? "text-gray-900 dark:text-gray-100 border-b-2 border-gray-900 dark:border-gray-100"
              : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
          }`}
        >
          Pipeline
          {trackedHouses.filter((h) => !h.archived).length > 0 && (
            <span className="ml-1.5 inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 text-xs text-gray-500 dark:text-gray-400">
              {trackedHouses.filter((h) => !h.archived).length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "history"
              ? "text-gray-900 dark:text-gray-100 border-b-2 border-gray-900 dark:border-gray-100"
              : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
          }`}
        >
          History
          {history.length > 0 && (
            <span className="ml-1.5 inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 text-xs text-gray-500 dark:text-gray-400">
              {history.length}
            </span>
          )}
        </button>
      </div>

      {/* Version footer */}
      <div className="shrink-0 px-4 py-1.5 text-right text-xs text-gray-300 dark:text-gray-600 select-none">
        v{APP_VERSION}
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-4">
        {activeTab === "results" && (
          <>
            {error && (
              <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/30 p-3 text-sm text-red-700 dark:text-red-400">
                {error}
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <svg className="h-8 w-8 animate-spin mb-3" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <p className="text-sm">Checking hazard zones…</p>
              </div>
            )}

            {!loading && !error && results.length === 0 && !matchedAddress && (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400 text-center">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-10 w-10 mb-3">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 0115 0z" />
                </svg>
                <p className="text-sm font-medium">Search an address above</p>
              </div>
            )}

            {!loading && results.length > 0 && (
              <>
                <HazardPanel results={results} matchedAddress={matchedAddress} />
                {activePinId && (
                  <button
                    onClick={() => {
                      handleRemoveHouse(activePinId);
                      setResults([]);
                      setMatchedAddress("");
                      setActivePinId(null);
                      setVisibleLayers(new Set());
                    }}
                    className="mt-2 w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-2 text-sm font-medium text-gray-500 dark:text-gray-400 hover:bg-red-50 hover:border-red-200 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:border-red-800 dark:hover:text-red-400 transition-colors"
                  >
                    Pass on this property
                  </button>
                )}
              </>
            )}
          </>
        )}

        {activeTab === "pipeline" && (
          <>
            <ImportListings onImport={handleImportListings} />
            <div className="mt-3">
              <PipelinePanel
                houses={trackedHouses}
                onUpdateStage={handleUpdateStage}
                onArchive={handleArchiveHouse}
                onUnarchive={handleUnarchiveHouse}
                onRemove={handleRemoveHouse}
                onSelect={handlePipelineSelect}
              />
            </div>
          </>
        )}

        {activeTab === "history" && (
          <SearchHistory
            history={history}
            onSelect={handleHistorySelect}
            onClear={handleClearHistory}
          />
        )}
      </div>
    </>
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Full-screen map */}
      <Map
        pins={pins}
        results={results}
        visibleLayers={visibleLayers}
        onPinClick={handlePinClick}
      />

      {/* Hamburger button - always top-left */}
      <div className="absolute top-3 left-3 z-20">
        <button
          onClick={() => setPanelOpen(!panelOpen)}
          className="flex items-center justify-center h-10 w-10 rounded-lg bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          title={panelOpen ? "Close panel" : "Open panel"}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
            {panelOpen ? (
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            ) : (
              <path fillRule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
            )}
          </svg>
        </button>
      </div>

      {/* Search bar - right of hamburger on mobile, centered on desktop */}
      <div className="absolute top-3 md:top-6 z-20 left-14 right-3 md:left-0 md:right-0 md:flex md:justify-center md:pointer-events-none md:px-3">
        <div className="w-full md:max-w-lg md:pointer-events-auto">
          <SearchBar onSearch={handleSearch} loading={loading} />
        </div>
      </div>

      {/* Desktop: side panel from left */}
      <div
        className={`hidden md:flex absolute top-0 left-0 z-10 h-full w-80 flex-col bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm border-r border-gray-200 dark:border-gray-700 shadow-xl transition-transform duration-300 ${
          panelOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="pt-14 flex flex-col flex-1 min-h-0">
          {panelContent}
        </div>
      </div>

      {/* Mobile: bottom sheet */}
      <div
        className={`md:hidden absolute bottom-0 left-0 right-0 z-10 flex flex-col bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm border-t border-gray-200 dark:border-gray-700 shadow-xl rounded-t-2xl transition-transform duration-300 ${
          panelOpen ? "translate-y-0" : "translate-y-full"
        }`}
        style={{ maxHeight: "70vh" }}
      >
        {/* Drag handle */}
        <div className="flex justify-center py-2 shrink-0">
          <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
        </div>
        {panelContent}
      </div>

      {/* Backdrop overlay on mobile when panel is open */}
      {panelOpen && (
        <div
          className="md:hidden absolute inset-0 z-[9] bg-black/20"
          onClick={() => setPanelOpen(false)}
        />
      )}

      {/* Layer legend — bottom-right, hidden on mobile when panel is open */}
      <div className={`hidden md:block`}>
        <HazardLegend results={results} visibleLayers={visibleLayers} onToggleLayer={handleToggleLayer} />
      </div>
      {!panelOpen && (
        <div className="md:hidden">
          <HazardLegend results={results} visibleLayers={visibleLayers} onToggleLayer={handleToggleLayer} />
        </div>
      )}
    </div>
  );
}
