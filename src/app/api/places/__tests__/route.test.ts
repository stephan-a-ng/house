import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "../route";
import { NextRequest } from "next/server";

function makeRequest(input: string): NextRequest {
  return new NextRequest(
    new URL(`http://localhost:3000/api/places?input=${encodeURIComponent(input)}`)
  );
}

describe("GET /api/places", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "test-api-key");
  });

  it("returns empty predictions for short input", async () => {
    const response = await GET(makeRequest("a"));
    const data = await response.json();
    expect(data.predictions).toEqual([]);
  });

  it("returns descriptions from new Places API for valid input", async () => {
    const mockResponse = {
      suggestions: [
        {
          placePrediction: {
            placeId: "ChIJ_secret_id_1",
            text: { text: "100 Main St, Los Angeles, CA, USA" },
          },
        },
        {
          placePrediction: {
            placeId: "ChIJ_secret_id_2",
            text: { text: "100 Main Ave, San Francisco, CA, USA" },
          },
        },
      ],
    };

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      })
    );

    const response = await GET(makeRequest("100 Main"));
    const data = await response.json();

    expect(data.predictions).toHaveLength(2);
    expect(data.predictions[0].description).toBe(
      "100 Main St, Los Angeles, CA, USA"
    );
    // placeId should not be present
    expect(data.predictions[0]).not.toHaveProperty("placeId");
  });

  it("returns 503 when API key is not configured", async () => {
    vi.stubEnv("GOOGLE_PLACES_KEY", "");

    const response = await GET(makeRequest("100 Main St"));
    expect(response.status).toBe(503);
  });
});
