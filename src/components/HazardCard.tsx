"use client";

import { HazardResult, RiskLevel } from "@/lib/types";

const RISK_STYLES: Record<RiskLevel, { bg: string; text: string; label: string }> = {
  none: { bg: "bg-gray-100", text: "text-gray-600", label: "None" },
  low: { bg: "bg-green-100", text: "text-green-800", label: "Low" },
  moderate: { bg: "bg-yellow-100", text: "text-yellow-800", label: "Moderate" },
  high: { bg: "bg-orange-100", text: "text-orange-800", label: "High" },
  "very-high": { bg: "bg-red-100", text: "text-red-800", label: "Very High" },
};

export default function HazardCard({
  result,
  visible,
  onToggle,
}: {
  result: HazardResult;
  visible: boolean;
  onToggle: (id: string) => void;
}) {
  const style = RISK_STYLES[result.risk];

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-medium text-gray-900 truncate">
              {result.name}
            </h4>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style.bg} ${style.text}`}
            >
              {style.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-600">{result.description}</p>
          {result.detail && (
            <p className="mt-0.5 text-xs text-gray-400">{result.detail}</p>
          )}
          {result.error && (
            <p className="mt-0.5 text-xs text-amber-600">
              ⚠ {result.error}
            </p>
          )}
        </div>
        {result.geojson && (
          <button
            onClick={() => onToggle(result.id)}
            className={`mt-1 shrink-0 rounded p-1 text-xs transition-colors ${
              visible
                ? "bg-gray-800 text-white"
                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
            }`}
            title={visible ? "Hide on map" : "Show on map"}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
            >
              {visible ? (
                <path d="M10 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
              ) : (
                <path
                  fillRule="evenodd"
                  d="M3.28 2.22a.75.75 0 00-1.06 1.06l14.5 14.5a.75.75 0 101.06-1.06l-1.745-1.745a10.029 10.029 0 003.3-4.38 1.651 1.651 0 000-1.185A10.004 10.004 0 009.999 3a9.956 9.956 0 00-4.744 1.194L3.28 2.22zM7.752 6.69l1.092 1.092a2.5 2.5 0 013.374 3.373l1.092 1.092a4 4 0 00-5.558-5.558z"
                  clipRule="evenodd"
                />
              )}
              <path d="M10 8a2 2 0 110 4 2 2 0 010-4z" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
