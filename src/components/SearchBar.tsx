"use client";

import { useState, useEffect, useRef, useCallback, FormEvent } from "react";

interface Prediction {
  description: string;
}

export default function SearchBar({
  onSearch,
  loading,
}: {
  onSearch: (address: string) => void;
  loading: boolean;
}) {
  const [address, setAddress] = useState("");
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);

  const fetchPredictions = useCallback(async (input: string) => {
    if (input.length < 3) {
      setPredictions([]);
      setIsOpen(false);
      return;
    }

    try {
      const res = await fetch(
        `/api/places?input=${encodeURIComponent(input)}`
      );
      const data = await res.json();
      const items: Prediction[] = data.predictions || [];
      setPredictions(items);
      setIsOpen(items.length > 0);
      setActiveIndex(-1);
    } catch {
      setPredictions([]);
      setIsOpen(false);
    }
  }, []);

  function handleInputChange(value: string) {
    setAddress(value);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      fetchPredictions(value);
    }, 300);
  }

  function selectPrediction(description: string) {
    setAddress(description);
    setPredictions([]);
    setIsOpen(false);
    onSearch(description);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!isOpen) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((prev) =>
          prev < predictions.length - 1 ? prev + 1 : 0
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((prev) =>
          prev > 0 ? prev - 1 : predictions.length - 1
        );
        break;
      case "Enter":
        if (activeIndex >= 0 && activeIndex < predictions.length) {
          e.preventDefault();
          selectPrediction(predictions[activeIndex].description);
        }
        break;
      case "Escape":
        setIsOpen(false);
        setActiveIndex(-1);
        break;
    }
  }

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = address.trim();
    if (trimmed.length > 0) {
      setIsOpen(false);
      onSearch(trimmed);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div ref={containerRef} className="relative">
        {/* Input with inset icons */}
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            {loading ? (
              <svg
                className="h-4 w-4 animate-spin text-gray-400"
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
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-4 w-4 text-gray-400"
              >
                <path
                  fillRule="evenodd"
                  d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                  clipRule="evenodd"
                />
              </svg>
            )}
          </div>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-autocomplete="list"
            aria-controls="places-listbox"
            aria-activedescendant={
              activeIndex >= 0 ? `place-option-${activeIndex}` : undefined
            }
            value={address}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search for an address..."
            className="h-12 md:h-10 w-full rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 pl-9 pr-20 text-sm text-gray-900 dark:text-gray-100 shadow-sm placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:border-gray-900 dark:focus:border-gray-300 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-300 disabled:opacity-50 transition-shadow"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || address.trim().length === 0}
            className="absolute inset-y-0 right-0 flex items-center rounded-r-md border-l border-gray-200 dark:border-gray-600 bg-gray-900 dark:bg-gray-100 px-3 text-xs font-medium text-white dark:text-gray-900 transition-colors hover:bg-gray-800 dark:hover:bg-gray-200 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </div>

        {/* Dropdown */}
        {isOpen && predictions.length > 0 && (
          <ul
            id="places-listbox"
            role="listbox"
            className="absolute z-50 mt-1.5 w-full overflow-hidden rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 shadow-md animate-dropdown"
          >
            <li className="px-3 py-1.5 text-[11px] font-medium tracking-wide text-gray-400 uppercase">
              Suggestions
            </li>
            {predictions.map((p, i) => (
              <li
                key={p.description}
                id={`place-option-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                className={`flex cursor-pointer items-center gap-2.5 px-3 py-3 md:py-2 text-sm transition-colors ${
                  i === activeIndex
                    ? "bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900"
                }`}
                onMouseDown={() => selectPrediction(p.description)}
                onMouseEnter={() => setActiveIndex(i)}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="h-3.5 w-3.5 shrink-0 text-gray-400"
                >
                  <path
                    fillRule="evenodd"
                    d="m9.69 18.933.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 00.281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 103 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 002.274 1.765 11.842 11.842 0 00.976.544l.062.029.018.008.006.003ZM10 11.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5Z"
                    clipRule="evenodd"
                  />
                </svg>
                <span className="truncate">{p.description}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}
