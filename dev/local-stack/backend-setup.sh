#!/bin/bash
# One-time bench setup for the local stack (runs inside the backend container).
# Frappe v16.56.0 on PostgreSQL, the three apps from plain copies of the mounted clones,
# a JWT signing key, test users and sample data (seed.py). Passwords come from the
# local-secrets volume and are never printed.
set -euo pipefail
D=/home/frappe/data
B=$D/bench
SITE=${SITE:-campaigns.example.invalid}
cd "$D"
if [ ! -d "$B" ]; then
	bench init --frappe-branch v16.56.0 --skip-redis-config-generation --skip-assets bench
fi
cd "$B"
bench set-config -g db_host db
bench set-config -g redis_cache redis://redis:6379/0
bench set-config -g redis_queue redis://redis:6379/1
bench set-config -g redis_socketio redis://redis:6379/2
mkdir -p "$D/src"
for app in oan_auth_service oan_messaging_connector oan_campaigns; do
	rm -rf "$D/src/$app"
	cp -R "/source/$app" "$D/src/$app"
	if [ ! -d "$D/src/$app/.git" ]; then # bench get-app needs a git repository
		git -C "$D/src/$app" init -q
		git -C "$D/src/$app" add -A
		git -C "$D/src/$app" -c user.name=local -c user.email=local@example.invalid commit -qm "local copy"
	fi
	[ -d "apps/$app" ] || bench get-app --soft-link "$D/src/$app"
done
./env/bin/pip install --quiet "zxing-cpp==3.2.0.post1"

if [ ! -d "sites/$SITE" ]; then
	bench new-site "$SITE" --db-type postgres --db-host db --db-root-username postgres \
		--db-root-password "$(cat /run/local/db_password)" --admin-password "$(cat /run/local/admin_password)"
fi
for app in oan_auth_service oan_messaging_connector oan_campaigns; do
	bench --site "$SITE" list-apps | grep -q "^$app" || bench --site "$SITE" install-app "$app"
done
bench --site "$SITE" set-config allow_tests true
bench --site "$SITE" set-config host_name "http://$SITE"

# JWT signing key for oan_auth_service (site-relative path, as the other services configure it).
mkdir -p "sites/$SITE/keys"
if [ ! -f "sites/$SITE/keys/jwt_v1.pem" ]; then
	./env/bin/python - "sites/$SITE/keys/jwt_v1.pem" <<'PY'
import sys
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
open(sys.argv[1], "wb").write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
PY
	chmod 600 "sites/$SITE/keys/jwt_v1.pem"
fi
bench --site "$SITE" set-config jwt_private_keys '{"v1": "keys/jwt_v1.pem"}' --parse
bench --site "$SITE" set-config jwt_current_kid v1
bench --site "$SITE" migrate

# Test users and sample data.
cd sites
../env/bin/python -c "
import frappe
frappe.init(site='$SITE', sites_path='.')
frappe.connect()
exec(open('/local/seed.py').read())
frappe.db.commit()
"
cd ..
echo "local setup done"
