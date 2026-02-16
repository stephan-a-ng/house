import { NextRequest, NextResponse } from "next/server";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/places");

const GOOGLE_PLACES_URL =
  "https://maps.googleapis.com/maps/api/place/autocomplete/json";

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
    const params = new URLSearchParams({
      input,
      key: apiKey,
      types: "address",
      components: "country:us",
    });

    const response = await fetch(`${GOOGLE_PLACES_URL}?${params}`, {
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`Google API returned ${response.status}`);
    }

    const data = await response.json();

    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
      log.warn("Google Places API error", { status: data.status, error: data.error_message });
      return NextResponse.json({ predictions: [] });
    }

    const predictions = (data.predictions || []).map(
      (p: { description: string }) => ({
        description: p.description,
      })
    );

    log.info("Places results", { count: predictions.length });

    return NextResponse.json({ predictions });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Places lookup failed";
    log.error("Places autocomplete failed", { error: message });
    return NextResponse.json({ predictions: [] });
  }
}
