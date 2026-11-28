#!/bin/bash
# What CI runs: lint, typecheck, unit tests, the API-types check and a production build.
set -euo pipefail
npm run lint
npm run typecheck
npm test
npm run api:check
npm run build
