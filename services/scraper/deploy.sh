#!/usr/bin/env bash
set -euo pipefail

PROJECT="ascendant-nova-487001-d2"
SERVICE="house-scraper"
REGION="us-central1"
MEMORY="1Gi"

echo "Deploying ${SERVICE} to project ${PROJECT} (region ${REGION})"
echo "---"

gcloud run deploy "$SERVICE" \
  --source . \
  --region "$REGION" \
  --project "$PROJECT" \
  --allow-unauthenticated \
  --memory "$MEMORY" \
  --cpu 1 \
  --concurrency 1 \
  --min-instances 0 \
  --max-instances 3 \
  --timeout 60

echo "---"
URL=$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format="value(status.url)")
echo "Deployed: ${URL}"
