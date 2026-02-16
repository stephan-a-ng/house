"use client";

import { HazardResult, HazardCategory } from "@/lib/types";
import HazardCard from "./HazardCard";

const CATEGORY_META: Record<
  HazardCategory,
  { label: string; icon: string; color: string }
> = {
  seismic: { label: "Seismic Hazards", icon: "🔴", color: "border-red-300" },
  fire: { label: "Fire Hazards", icon: "🟠", color: "border-orange-300" },
  flood: { label: "Flood Hazards", icon: "🔵", color: "border-blue-300" },
};

const CATEGORY_ORDER: HazardCategory[] = ["seismic", "fire", "flood"];

export default function HazardPanel({
  results,
  visibleLayers,
  onToggleLayer,
  matchedAddress,
}: {
  results: HazardResult[];
  visibleLayers: Set<string>;
  onToggleLayer: (id: string) => void;
  matchedAddress: string;
}) {
  const grouped = CATEGORY_ORDER.map((cat) => ({
    category: cat,
    meta: CATEGORY_META[cat],
    items: results.filter((r) => r.category === cat),
  }));

  const activeHazards = results.filter(
    (r) => r.risk !== "none" && !r.error
  ).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg bg-white p-3 shadow-sm border border-gray-200">
        <p className="text-sm text-gray-500">Results for</p>
        <p className="text-sm font-medium text-gray-900 mt-0.5">
          {matchedAddress}
        </p>
        <div className="mt-2 flex items-center gap-2">
          {activeHazards > 0 ? (
            <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
              {activeHazards} hazard{activeHazards !== 1 ? "s" : ""} detected
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700">
              No hazards detected
            </span>
          )}
        </div>
      </div>

      {grouped.map(({ category, meta, items }) => (
        <div key={category}>
          <h3
            className={`mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500 border-b pb-1.5 ${meta.color}`}
          >
            <span>{meta.icon}</span>
            {meta.label}
          </h3>
          <div className="flex flex-col gap-2">
            {items.map((result) => (
              <HazardCard
                key={result.id}
                result={result}
                visible={visibleLayers.has(result.id)}
                onToggle={onToggleLayer}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
