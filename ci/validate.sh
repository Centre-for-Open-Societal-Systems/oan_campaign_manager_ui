#!/bin/sh
# What CI runs: lint, typecheck, unit tests, the API-types check and a production build.
set -eu
npm run lint
npm run typecheck
npm test
npm run api:check
npm run build
