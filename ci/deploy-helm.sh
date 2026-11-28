#!/usr/bin/env bash
# Install or upgrade the portal (chart helm/oan-campaigns-ui) next to the backend. Called by Jenkins.
set -euo pipefail
: "${KUBECONFIG:?KUBECONFIG is required}"
: "${CAMPAIGNS_NAMESPACE:?CAMPAIGNS_NAMESPACE is required}"
: "${IMMUTABLE_TAG:?IMMUTABLE_TAG is required}"
DEPLOY_ENV="${DEPLOY_ENV:-dev}"
RELEASE="${UI_RELEASE:-campaigns}"
VALUES="helm/environments/${DEPLOY_ENV}/oan-campaigns-ui.yaml"
NS="${CAMPAIGNS_NAMESPACE}"

kubectl get namespace "${NS}" >/dev/null 2>&1 || kubectl create namespace "${NS}"
helm lint helm/oan-campaigns-ui -f "${VALUES}" --set image.tag="${IMMUTABLE_TAG}"
if ! helm upgrade --install "${RELEASE}-ui" helm/oan-campaigns-ui --namespace "${NS}" -f "${VALUES}" \
  --set image.tag="${IMMUTABLE_TAG}" --atomic --wait --timeout 10m; then
  echo "=== helm upgrade failed ==="
  helm -n "${NS}" history "${RELEASE}-ui" --max 3 || true
  exit 1
fi
helm -n "${NS}" status "${RELEASE}-ui"
echo "=== ${DEPLOY_ENV} portal deploy complete: ${IMMUTABLE_TAG} ==="
