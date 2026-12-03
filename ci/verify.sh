#!/usr/bin/env bash
# Verify the deployed portal responds cleanly on its configured PUBLIC_URL.
# Called by Jenkins on the oan-ci-deploy agent.
set -euo pipefail

DEPLOY_ENV="${DEPLOY_ENV:-dev}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VALUES="${ROOT}/helm/environments/${DEPLOY_ENV}/oan-campaigns-ui.yaml"

url=$(grep -E '^[[:space:]]*PUBLIC_URL:' "${VALUES}" | awk '{print $2}' | tr -d '"' | tr -d "'" || true)
if [[ -z "${url}" || "${url}" == *".example.invalid"* ]]; then
  echo "Skipping HTTP verify: PUBLIC_URL is placeholder (${url:-empty})"
  exit 0
fi

for i in $(seq 1 10); do
  code=$(curl -s -o /dev/null -w "%{http_code}" -m 10 "${url}" || true)
  echo "attempt $i: ${url} -> $code"
  if [[ "$code" == "200" || "$code" == "307" || "$code" == "302" ]]; then
    exit 0
  fi
  sleep 6
done

echo "campaigns-ui did not respond cleanly at ${url}"
exit 1
