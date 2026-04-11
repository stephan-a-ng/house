"use client";

import { HistoryEntry } from "@/lib/types";

function formatRelativeTime(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function SearchHistory({
  history,
  onSelect,
  onClear,
}: {
  history: HistoryEntry[];
  onSelect: (address: string) => void;
  onClear: () => void;
}) {
  if (history.length === 0) {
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
            d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <p className="text-sm font-medium">No search history</p>
        <p className="text-xs mt-1">Your searched addresses will appear here</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {history.map((entry) => (
        <button
          key={`${entry.address}-${entry.timestamp}`}
          onClick={() => onSelect(entry.address)}
          className="w-full text-left rounded-lg bg-white dark:bg-gray-800 p-4 md:p-3 shadow-sm border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
            {entry.address}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-xs text-gray-400">
              {formatRelativeTime(entry.timestamp)}
            </span>
            {entry.hazardCount > 0 ? (
              <span className="inline-flex items-center rounded-full bg-red-50 dark:bg-red-900/30 px-2 py-0.5 text-xs font-medium text-red-700 dark:text-red-400">
                {entry.hazardCount} hazard{entry.hazardCount !== 1 ? "s" : ""}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-green-50 dark:bg-green-900/30 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                No hazards
              </span>
            )}
          </div>
        </button>
      ))}

      <button
        onClick={onClear}
        className="mt-2 text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
      >
        Clear history
      </button>
    </div>
  );
}
