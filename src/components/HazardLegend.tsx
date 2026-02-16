"use client";

import { HazardResult } from "@/lib/types";

export default function HazardLegend({
  results,
  visibleLayers,
}: {
  results: HazardResult[];
  visibleLayers: Set<string>;
}) {
  const visible = results.filter(
    (r) => visibleLayers.has(r.id) && r.geojson !== null
  );

  if (visible.length === 0) return null;

  return (
    <div className="absolute bottom-6 left-4 z-10 rounded-lg bg-white/90 backdrop-blur px-3 py-2 shadow-lg border border-gray-200">
      <p className="text-xs font-semibold text-gray-600 mb-1.5">Layers</p>
      <div className="flex flex-col gap-1">
        {visible.map((r) => (
          <div key={r.id} className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-sm"
              style={{ backgroundColor: r.color, opacity: 0.6 }}
            />
            <span className="text-xs text-gray-700">{r.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
