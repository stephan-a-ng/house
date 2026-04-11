"use client";

import { useState } from "react";

interface ImportedListing {
  address: string;
  street: string;
  cityStateZip: string;
  price: string;
  beds: string;
  baths: string;
  sqft: string;
  mls: string;
}

export default function ImportListings({
  onImport,
}: {
  onImport: (listings: ImportedListing[]) => void;
}) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);

  async function handleImport() {
    const trimmed = url.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(`/api/import-listings?url=${encodeURIComponent(trimmed)}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Import failed");
      }

      const listings: ImportedListing[] = data.listings || [];
      if (listings.length === 0) {
        setError("No listings found at that link");
        return;
      }

      onImport(listings);
      setResult({ imported: listings.length, skipped: 0 });
      setUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleImport()}
          placeholder="Paste MLS link..."
          disabled={loading}
          className="flex-1 min-w-0 h-9 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:border-gray-900 dark:focus:border-gray-300 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-300 disabled:opacity-50"
        />
        <button
          onClick={handleImport}
          disabled={loading || !url.trim()}
          className="shrink-0 h-9 px-3 rounded-md bg-gray-900 dark:bg-gray-100 text-xs font-medium text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? "Importing..." : "Import"}
        </button>
      </div>

      {loading && (
        <p className="text-xs text-gray-400 dark:text-gray-500">
          Loading MLS page... this may take a few seconds on first use.
        </p>
      )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}

      {result && (
        <p className="text-xs text-green-600 dark:text-green-400">
          Imported {result.imported} listing{result.imported !== 1 ? "s" : ""}
          {result.skipped > 0 && ` (${result.skipped} already tracked)`}
        </p>
      )}
    </div>
  );
}
