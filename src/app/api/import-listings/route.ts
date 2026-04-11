import { NextRequest, NextResponse } from "next/server";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/import-listings");

const SCRAPER_URL = process.env.SCRAPER_URL || "https://house-scraper-537479330777.us-central1.run.app";

export async function GET(request: NextRequest) {
  const mlsUrl = request.nextUrl.searchParams.get("url");

  if (!mlsUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  if (!mlsUrl.includes("paragonrels.com")) {
    return NextResponse.json({ error: "Only Paragon MLS links are supported" }, { status: 400 });
  }

  log.info("Import listings request", { mlsUrl });

  try {
    const scraperRes = await fetch(
      `${SCRAPER_URL}/scrape?url=${encodeURIComponent(mlsUrl)}`,
      { signal: AbortSignal.timeout(45000) }
    );

    if (!scraperRes.ok) {
      const err = await scraperRes.json().catch(() => ({ error: "Scraper error" }));
      log.error("Scraper returned error", { status: scraperRes.status, error: err });
      return NextResponse.json(
        { error: err.error || `Scraper returned ${scraperRes.status}` },
        { status: 502 }
      );
    }

    const data = await scraperRes.json();
    log.info("Listings scraped", { count: data.count });

    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    log.error("Import failed", { error: message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
