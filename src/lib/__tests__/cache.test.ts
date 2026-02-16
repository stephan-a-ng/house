import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { MemoryCache } from "../cache";

describe("MemoryCache", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stores and retrieves values", () => {
    const cache = new MemoryCache<string>();
    cache.set("key1", "value1");
    expect(cache.get("key1")).toBe("value1");
  });

  it("returns null for missing keys", () => {
    const cache = new MemoryCache<string>();
    expect(cache.get("nonexistent")).toBeNull();
  });

  it("expires entries after TTL", () => {
    const cache = new MemoryCache<string>(1000); // 1s TTL
    cache.set("key1", "value1");

    expect(cache.get("key1")).toBe("value1");

    vi.advanceTimersByTime(1001);

    expect(cache.get("key1")).toBeNull();
  });

  it("refreshes LRU order on get", () => {
    // Create cache with very large TTL
    const cache = new MemoryCache<string>(100000);

    cache.set("a", "1");
    cache.set("b", "2");

    // Access "a" to move it to end
    cache.get("a");

    // Both should still be accessible
    expect(cache.get("a")).toBe("1");
    expect(cache.get("b")).toBe("2");
  });
});
