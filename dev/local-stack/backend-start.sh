#!/bin/bash
# Backend container: set the bench up once (backend-setup.sh), then serve the site on :8000.
set -euo pipefail
B=/home/frappe/data/bench
if [ ! -f "$B/.local-setup-done" ]; then
	bash /local/backend-setup.sh
	touch "$B/.local-setup-done"
fi
cd "$B"
exec bench serve --port 8000 --noreload
