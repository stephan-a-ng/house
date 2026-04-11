# Deployment

## GCP Configuration

| Setting | Value |
|---------|-------|
| **Project** | `ascendant-nova-487001-d2` (moonfive-site) |
| **Service** | `house-hazard-frontend` |
| **Region** | `us-central1` |
| **URL** | https://house-hazard-frontend-537479330777.us-central1.run.app |
| **Memory** | 512Mi |

## Environment Variables

| Variable | Type | How Set |
|----------|------|---------|
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Build-time (public) | `.env.production` baked into Docker image |
| `GOOGLE_PLACES_KEY` | Runtime (server-only) | Passed via `--set-env-vars` in deploy script |

## Version Tracking

Version is defined in `src/lib/constants.ts` (`APP_VERSION`) and displayed in the panel footer.

**Before every deploy**, increment the version using `major.minor.patch`:
- `patch` — bug fixes, small tweaks
- `minor` — new features (e.g., pin color coding, caching)
- `major` — breaking changes or major redesigns

```bash
# Current version location
src/lib/constants.ts → APP_VERSION
```

After deploying, verify the version appears in the panel footer on the live URL.

## Deploy

```bash
# 1. Increment APP_VERSION in src/lib/constants.ts
# 2. Run deploy
./deploy.sh
# 3. Verify version in panel footer at the live URL
```

## Local Data Files

The app bundles static hazard data in `public/data/` (~33 MB total). These are included in the Docker image and loaded into server memory on first request. To update:

```bash
npx tsx scripts/download-hazard-data.ts   # re-download from ArcGIS
npx tsx scripts/simplify-fire-data.ts     # simplify fire polygons
./deploy.sh                               # redeploy
```
