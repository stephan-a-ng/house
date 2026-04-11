import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ENV_FILE = path.resolve(__dirname, "../../.env.local");
const ENV_FALLBACK = path.resolve(__dirname, "../../.env");

function loadEnvFile(): Record<string, string> {
  const filePath = fs.existsSync(ENV_FILE) ? ENV_FILE : fs.existsSync(ENV_FALLBACK) ? ENV_FALLBACK : null;
  if (!filePath) return {};

  const content = fs.readFileSync(filePath, "utf-8");
  const vars: Record<string, string> = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    vars[key] = value;
  }
  return vars;
}

const REQUIRED_ENV_VARS = [
  { key: "NEXT_PUBLIC_MAPBOX_TOKEN", reason: "Mapbox GL map rendering" },
  { key: "GOOGLE_PLACES_KEY", reason: "Google Places address autocomplete" },
];

describe("environment variables", () => {
  const envVars = loadEnvFile();

  it("should have a .env.local or .env file", () => {
    const exists = fs.existsSync(ENV_FILE) || fs.existsSync(ENV_FALLBACK);
    expect(exists, "Missing .env.local or .env file. Copy .env.example to .env.local and fill in values.").toBe(true);
  });

  for (const { key, reason } of REQUIRED_ENV_VARS) {
    it(`should have ${key} set (required for ${reason})`, () => {
      const value = process.env[key] || envVars[key];
      expect(
        value && value.length > 0 && !value.startsWith("your_"),
        `${key} is missing or has a placeholder value. Required for: ${reason}`,
      ).toBe(true);
    });
  }
});
