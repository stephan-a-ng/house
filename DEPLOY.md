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

## Deploy

```bash
./deploy.sh
```

## Local Data Files

The app bundles static hazard data in `public/data/` (~33 MB total). These are included in the Docker image and loaded into server memory on first request. To update:

```bash
npx tsx scripts/download-hazard-data.ts   # re-download from ArcGIS
npx tsx scripts/simplify-fire-data.ts     # simplify fire polygons
./deploy.sh                               # redeploy
```
