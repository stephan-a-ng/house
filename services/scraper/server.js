const express = require("express");
const puppeteer = require("puppeteer");

const app = express();
const PORT = process.env.PORT || 8080;

app.get("/scrape", async (req, res) => {
  const url = req.query.url;
  if (!url || !url.includes("paragonrels.com")) {
    return res.status(400).json({ error: "Missing or invalid MLS URL" });
  }

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--single-process",
      ],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });

    // Wait for listing cards to render
    await page.waitForSelector("[role='group']", { timeout: 15000 });

    // Scroll to load all listings (lazy-loaded)
    let prevCount = 0;
    for (let i = 0; i < 20; i++) {
      const count = await page.$$eval("[role='group']", (els) => els.length);
      if (count === prevCount && i > 0) break;
      prevCount = count;
      // Scroll the listing container to trigger lazy loading
      await page.$eval("[role='group']", (el) => {
        const container = el.parentElement;
        if (container) container.scrollTop = container.scrollHeight;
      });
      await new Promise((r) => setTimeout(r, 500));
    }

    // Extract listing data from the DOM using page.$$eval
    const listings = await page.$$eval("[role='group']", (groups) => {
      const results = [];

      for (const group of groups) {
        const heading = group.querySelector("h6");
        if (!heading) continue;

        const street = heading.textContent?.trim().replace(/\.$/, "") || "";
        const paragraphs = group.querySelectorAll("p");
        let cityStateZip = "";
        let mls = "";

        for (const p of paragraphs) {
          const text = p.textContent?.trim() || "";
          if (/,\s*CA\s+\d{4,5}/.test(text)) {
            cityStateZip = text;
          }
          if (text.startsWith("MLS#")) {
            mls = text.replace(/MLS#\s*/, "").split(" - ")[0].trim();
          }
        }

        // Extract price, beds, baths, sqft from text content
        const allText = group.textContent || "";
        let price = "";
        const priceMatch = allText.match(/\$[\d,]+/);
        if (priceMatch) price = priceMatch[0];

        let beds = "", baths = "", sqft = "";
        const bedMatch = allText.match(/Beds:\s*(\d+)/);
        const bathMatch = allText.match(/Baths:\s*(\d+)/);
        const sqftMatch = allText.match(/SQFT:\s*([\d,]+)/);
        if (bedMatch) beds = bedMatch[1];
        if (bathMatch) baths = bathMatch[1];
        if (sqftMatch) sqft = sqftMatch[1];

        if (street && cityStateZip) {
          results.push({
            address: street + ", " + cityStateZip,
            street,
            cityStateZip,
            price,
            beds,
            baths,
            sqft,
            mls,
          });
        }
      }

      return results;
    });

    await browser.close();
    browser = null;

    res.json({ listings, count: listings.length });
  } catch (err) {
    if (browser) await browser.close();
    console.error("Scrape error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log("Scraper service listening on port " + PORT);
});
