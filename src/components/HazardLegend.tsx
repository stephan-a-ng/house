"use client";

import { useState } from "react";
import { HazardResult } from "@/lib/types";

export default function HazardLegend({
  results,
  visibleLayers,
  onToggleLayer,
}: {
  results: HazardResult[];
  visibleLayers: Set<string>;
  onToggleLayer: (id: string) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  const toggleable = results.filter((r) => r.geojson !== null);
  if (toggleable.length === 0) return null;

  return (
    <div className="absolute bottom-6 right-4 md:bottom-auto md:top-3 z-10 rounded-lg bg-white/90 dark:bg-gray-800/90 backdrop-blur shadow-lg border border-gray-200 dark:border-gray-700 max-w-[220px]">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center justify-between w-full px-3 py-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300"
      >
        Layers
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`h-3.5 w-3.5 transition-transform ${collapsed ? "rotate-180" : ""}`}
        >
          <path
            fillRule="evenodd"
            d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      {!collapsed && (
        <div className="flex flex-col border-t border-gray-200 dark:border-gray-700">
          {toggleable.map((r) => {
            const active = visibleLayers.has(r.id);
            return (
              <button
                key={r.id}
                onClick={() => onToggleLayer(r.id)}
                className="flex items-center gap-2 px-3 py-1.5 text-left hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors"
              >
                <span
                  className="inline-block h-3 w-3 rounded-sm shrink-0 border"
                  style={{
                    backgroundColor: active ? r.color : "transparent",
                    borderColor: r.color,
                    opacity: active ? 0.7 : 0.3,
                  }}
                />
                <span
                  className={`text-xs truncate ${
                    active
                      ? "text-gray-700 dark:text-gray-300"
                      : "text-gray-400 dark:text-gray-500"
                  }`}
                >
                  {r.name}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
