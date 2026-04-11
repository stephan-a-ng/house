#!/usr/bin/env bash
set -euo pipefail

PROJECT="ascendant-nova-487001-d2"
SERVICE="house-hazard-frontend"
REGION="us-central1"
MEMORY="512Mi"

# Read secrets from .env.local (not committed to git)
if [ ! -f .env.local ]; then
  echo "Error: .env.local not found. Create it with NEXT_PUBLIC_MAPBOX_TOKEN and GOOGLE_PLACES_KEY."
  exit 1
fi

MAPBOX_TOKEN=$(grep NEXT_PUBLIC_MAPBOX_TOKEN .env.local | cut -d= -f2)
PLACES_KEY=$(grep GOOGLE_PLACES_KEY .env.local | cut -d= -f2)

# Create .env.production for the build (not committed to git)
echo "NEXT_PUBLIC_MAPBOX_TOKEN=${MAPBOX_TOKEN}" > .env.production
trap 'rm -f .env.production' EXIT

echo "Deploying ${SERVICE} to project ${PROJECT} (region ${REGION})"
echo "---"

gcloud run deploy "$SERVICE" \
  --source . \
  --region "$REGION" \
  --project "$PROJECT" \
  --allow-unauthenticated \
  --memory "$MEMORY" \
  --set-env-vars="GOOGLE_PLACES_KEY=${PLACES_KEY}"

echo "---"
echo "Deployed: https://${SERVICE}-537479330777.${REGION}.run.app"
