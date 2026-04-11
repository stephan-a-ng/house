"use client";

import { HazardResult, RiskLevel } from "@/lib/types";

const RISK_ORDER: RiskLevel[] = ["very-high", "high", "moderate", "low", "none"];

const RISK_STYLES: Record<RiskLevel, { bg: string; text: string; label: string }> = {
  none: { bg: "bg-gray-100 dark:bg-gray-700", text: "text-gray-500 dark:text-gray-400", label: "None" },
  low: { bg: "bg-green-100 dark:bg-green-900/40", text: "text-green-700 dark:text-green-300", label: "Low" },
  moderate: { bg: "bg-yellow-100 dark:bg-yellow-900/40", text: "text-yellow-700 dark:text-yellow-300", label: "Mod" },
  high: { bg: "bg-orange-100 dark:bg-orange-900/40", text: "text-orange-700 dark:text-orange-300", label: "High" },
  "very-high": { bg: "bg-red-100 dark:bg-red-900/40", text: "text-red-700 dark:text-red-300", label: "V.High" },
};

// Always informational
const ALWAYS_INFO_IDS = new Set(["landslide"]);
// Informational unless high/very-high risk
const CONDITIONAL_INFO_IDS = new Set(["faults"]);

export default function HazardPanel({
  results,
  matchedAddress,
}: {
  results: HazardResult[];
  matchedAddress: string;
}) {
  const hazardResults = results.filter((r) => {
    if (ALWAYS_INFO_IDS.has(r.id)) return false;
    if (CONDITIONAL_INFO_IDS.has(r.id)) {
      return r.risk === "very-high" || r.risk === "high";
    }
    return true;
  });
  const infoResults = results.filter((r) => {
    if (ALWAYS_INFO_IDS.has(r.id)) return true;
    if (CONDITIONAL_INFO_IDS.has(r.id)) {
      return r.risk !== "very-high" && r.risk !== "high";
    }
    return false;
  });

  const sorted = [...hazardResults].sort(
    (a, b) => RISK_ORDER.indexOf(a.risk) - RISK_ORDER.indexOf(b.risk)
  );

  const detected = sorted.filter((r) => r.risk !== "none");
  const clear = sorted.filter((r) => r.risk === "none");

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg bg-white dark:bg-gray-800 p-3 shadow-sm border border-gray-200 dark:border-gray-700">
        <p className="text-sm text-gray-500 dark:text-gray-400">Results for</p>
        <p className="text-sm font-medium text-gray-900 dark:text-gray-100 mt-0.5">
          {matchedAddress}
        </p>
        <div className="mt-2">
          {detected.length > 0 ? (
            <span className="inline-flex items-center rounded-full bg-red-50 dark:bg-red-900/30 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:text-red-400">
              {detected.length} hazard{detected.length !== 1 ? "s" : ""} detected
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-green-50 dark:bg-green-900/30 px-2.5 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
              No hazards detected
            </span>
          )}
        </div>
      </div>

      <div className="rounded-lg bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        {detected.map((result) => {
          const style = RISK_STYLES[result.risk];
          return (
            <div
              key={result.id}
              className="flex items-center justify-between gap-3 px-3 py-2 border-b border-gray-100 dark:border-gray-700 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm text-gray-900 dark:text-gray-100">
                  {result.name}
                </p>
                {result.description && (
                  <p className="text-xs text-gray-400 dark:text-gray-500 truncate mt-0.5">
                    {result.description}
                  </p>
                )}
                {result.error && (
                  <p className="text-xs text-amber-600 mt-0.5">⚠ {result.error}</p>
                )}
              </div>
              <span
                className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style.bg} ${style.text}`}
              >
                {style.label}
              </span>
            </div>
          );
        })}

        {detected.length > 0 && clear.length > 0 && (
          <div className="border-b-2 border-gray-200 dark:border-gray-600" />
        )}

        {clear.map((result) => (
          <div
            key={result.id}
            className="flex items-center justify-between gap-3 px-3 py-1.5 border-b border-gray-50 dark:border-gray-700/50 last:border-b-0"
          >
            <p className="text-xs text-gray-400 dark:text-gray-500 truncate">
              {result.name}
            </p>
            {result.error ? (
              <span className="shrink-0 text-xs text-amber-600">⚠</span>
            ) : (
              <span className="shrink-0 text-xs text-gray-300 dark:text-gray-600">
                None
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Good to know section */}
      {infoResults.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-1.5 px-1">
            Good to know
          </p>
          <div className="rounded-lg bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            {infoResults.map((result) => {
              const style = RISK_STYLES[result.risk];
              return (
                <div
                  key={result.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 border-b border-gray-100 dark:border-gray-700 last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-gray-900 dark:text-gray-100">
                      {result.name}
                    </p>
                    {result.description && (
                      <p className="text-xs text-gray-400 dark:text-gray-500 truncate mt-0.5">
                        {result.description}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style.bg} ${style.text}`}
                  >
                    {style.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
