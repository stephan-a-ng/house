"use client";

import { useState } from "react";
import { TrackedHouse, PipelineStage } from "@/lib/types";

const STAGE_LABELS: Record<PipelineStage, string> = {
  "todo": "To Do",
  "hazard-inspection": "Hazard Inspection",
  "remote-inspection": "Remote Inspection",
  "disclosure-request": "Disclosure Request",
  "disclosure-review": "Disclosure Review",
  "house-tour": "House Tour",
  "patricia-tour": "Patricia Tour",
  "manual-disclosure-review": "Manual Disclosure Review",
  "submit-offer": "Submit Offer",
};

const STAGES = Object.keys(STAGE_LABELS) as PipelineStage[];

export default function PipelinePanel({
  houses,
  onUpdateStage,
  onArchive,
  onUnarchive,
  onRemove,
  onSelect,
}: {
  houses: TrackedHouse[];
  onUpdateStage: (id: string, stage: PipelineStage) => void;
  onArchive: (id: string) => void;
  onUnarchive: (id: string) => void;
  onRemove: (id: string) => void;
  onSelect: (house: TrackedHouse) => void;
}) {
  const [showArchive, setShowArchive] = useState(false);

  const active = houses.filter((h) => !h.archived);
  const archived = houses.filter((h) => h.archived);

  if (active.length === 0 && archived.length === 0) {
    return (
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
            d="M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"
          />
        </svg>
        <p className="text-sm font-medium">No tracked houses</p>
        <p className="text-xs mt-1">Search for an address to start tracking</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {showArchive ? `Archived (${archived.length})` : `Active (${active.length})`}
        </span>
        {archived.length > 0 && (
          <button
            onClick={() => setShowArchive(!showArchive)}
            className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            {showArchive ? "Show Active" : `Show Archive (${archived.length})`}
          </button>
        )}
      </div>

      {/* Active houses */}
      {!showArchive &&
        active.map((house) => (
          <div
            key={house.id}
            className="rounded-lg bg-white dark:bg-gray-800 p-3 shadow-sm border border-gray-200 dark:border-gray-700"
          >
            <button
              onClick={() => onSelect(house)}
              className="w-full text-left text-sm font-medium text-gray-900 dark:text-gray-100 truncate hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
              title={house.address}
            >
              {house.address}
            </button>
            <div className="mt-2 flex items-center gap-2">
              <select
                value={house.stage}
                onChange={(e) =>
                  onUpdateStage(house.id, e.target.value as PipelineStage)
                }
                className="flex-1 rounded border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 px-2 py-2 md:py-1 text-xs text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
              <button
                onClick={() => onArchive(house.id)}
                className="shrink-0 rounded p-2 md:p-1 text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                title="Archive"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="h-4 w-4"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>
        ))}

      {/* Archived houses */}
      {showArchive &&
        archived.map((house) => (
          <div
            key={house.id}
            className="rounded-lg bg-white dark:bg-gray-800 p-3 shadow-sm border border-gray-200 dark:border-gray-700 opacity-60"
          >
            <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate" title={house.address}>
              {house.address}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {STAGE_LABELS[house.stage]}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <button
                onClick={() => onUnarchive(house.id)}
                className="text-xs text-blue-600 hover:text-blue-800 transition-colors"
              >
                Restore
              </button>
              <button
                onClick={() => onRemove(house.id)}
                className="text-xs text-red-500 hover:text-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
    </div>
  );
}
