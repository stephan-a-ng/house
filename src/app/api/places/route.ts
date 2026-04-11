import { NextRequest, NextResponse } from "next/server";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/places");

const PLACES_AUTOCOMPLETE_URL =
  "https://places.googleapis.com/v1/places:autocomplete";

interface PlacePrediction {
  placePrediction?: {
    text?: { text?: string };
  };
}

export async function GET(request: NextRequest) {
  const input = request.nextUrl.searchParams.get("input") ?? "";

  if (input.length < 2) {
    return NextResponse.json({ predictions: [] });
  }

  const apiKey = process.env.GOOGLE_PLACES_KEY;
  if (!apiKey) {
    log.error("GOOGLE_PLACES_KEY not configured");
    return NextResponse.json(
      { error: "Places service not configured" },
      { status: 503 }
    );
  }

  log.info("Places autocomplete request", { input });

  try {
    const response = await fetch(PLACES_AUTOCOMPLETE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
      },
      body: JSON.stringify({
        input,
        includedRegionCodes: ["us"],
        includedPrimaryTypes: ["street_address", "subpremise", "premise"],
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Google API returned ${response.status}: ${errorBody}`);
    }

    const data = await response.json();
    const suggestions: PlacePrediction[] = data.suggestions || [];

    const predictions = suggestions
      .map((s) => s.placePrediction?.text?.text)
      .filter((text): text is string => !!text)
      .map((description) => ({ description }));

    log.info("Places results", { count: predictions.length });

    return NextResponse.json({ predictions });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Places lookup failed";
    log.error("Places autocomplete failed", { error: message });
    return NextResponse.json({ predictions: [] });
  }
}
