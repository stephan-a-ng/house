import { describe, it, expect } from "vitest";
import { encodeGeohash } from "../geohash";

describe("encodeGeohash", () => {
  it("returns a string of correct precision", () => {
    const hash = encodeGeohash(34.05, -118.25, 6);
    expect(hash).toHaveLength(6);
  });

  it("is deterministic", () => {
    const a = encodeGeohash(34.05, -118.25);
    const b = encodeGeohash(34.05, -118.25);
    expect(a).toBe(b);
  });

  it("produces distinct hashes for distant coordinates", () => {
    const la = encodeGeohash(34.05, -118.25);
    const sf = encodeGeohash(37.77, -122.42);
    expect(la).not.toBe(sf);
  });

  it("respects custom precision", () => {
    const short = encodeGeohash(34.05, -118.25, 4);
    const long = encodeGeohash(34.05, -118.25, 8);
    expect(short).toHaveLength(4);
    expect(long).toHaveLength(8);
  });
});
