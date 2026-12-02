#!/usr/bin/env bash
# Install or upgrade the portal (packaged chart built-chart/oan-campaigns-ui-<tag>.tgz) next to the backend.
# Called by Jenkins on the oan-ci-deploy agent.
set -euo pipefail
: "${KUBECONFIG:?KUBECONFIG is required}"
: "${CAMPAIGNS_NAMESPACE:?CAMPAIGNS_NAMESPACE is required}"
: "${IMMUTABLE_TAG:?IMMUTABLE_TAG is required}"
: "${IMAGE_REPOSITORY:?IMAGE_REPOSITORY is required}"

DEPLOY_ENV="${DEPLOY_ENV:-dev}"
RELEASE="${UI_RELEASE:-campaigns}"
HELM_RELEASE="${RELEASE}-ui"
NS="${CAMPAIGNS_NAMESPACE}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CHART_TGZ="${ROOT}/built-chart/oan-campaigns-ui-${IMMUTABLE_TAG}.tgz"
CHART_REF="${CHART_TGZ}"
if [[ ! -f "${CHART_TGZ}" ]]; then
  echo "${CHART_TGZ} not found; falling back to local chart directory" >&2
  CHART_REF="${ROOT}/helm/oan-campaigns-ui"
fi
VALUES="${ROOT}/helm/environments/${DEPLOY_ENV}/oan-campaigns-ui.yaml"

echo "=== Deploying ${HELM_RELEASE} to namespace ${NS} (${DEPLOY_ENV}) ==="
echo "    image: ${IMAGE_REPOSITORY}:${IMMUTABLE_TAG}"

kubectl get namespace "${NS}" >/dev/null 2>&1 || kubectl create namespace "${NS}"
helm lint "${CHART_REF}" -f "${VALUES}" \
  --set image.repository="${IMAGE_REPOSITORY}" \
  --set image.tag="${IMMUTABLE_TAG}"

echo "=== Pre-flight: render the chart and validate it against the API server ==="
helm template "${HELM_RELEASE}" "${CHART_REF}" \
  --namespace "${NS}" \
  --values "${VALUES}" \
  --set image.repository="${IMAGE_REPOSITORY}" \
  --set image.tag="${IMMUTABLE_TAG}" \
  | kubectl apply --dry-run=server --namespace "${NS}" -f -

if ! helm upgrade --install "${HELM_RELEASE}" "${CHART_REF}" \
  --namespace "${NS}" \
  --values "${VALUES}" \
  --set image.repository="${IMAGE_REPOSITORY}" \
  --set image.tag="${IMMUTABLE_TAG}" \
  --atomic \
  --wait \
  --timeout 10m; then
  echo "=== helm upgrade failed ==="
  helm -n "${NS}" history "${HELM_RELEASE}" --max 3 || true
  exit 1
fi

helm -n "${NS}" status "${HELM_RELEASE}"
kubectl rollout status deployment \
  -l "app.kubernetes.io/instance=${HELM_RELEASE}" \
  -n "${NS}" \
  --timeout=3m || true
echo "=== ${DEPLOY_ENV} portal deploy complete: ${IMMUTABLE_TAG} ==="
