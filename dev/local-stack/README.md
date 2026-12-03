# Local stack: the portal against the real backend

Runs the portal with the real OAN Campaigns backend on this machine, to check the screens
end to end. Test data only.

| Service | What it is | Address |
|---|---|---|
| `backend` | Frappe v16 bench on PostgreSQL 16 with `oan_auth_service`, `oan_messaging_connector` and `oan_campaigns` from plain clones on this machine; test users and sample data (`seed.py`) | inside the network only |
| `iam` | A stub of the registry IAM: a page to pick a test user, who is signed in against the backend's own login | http://localhost:8410 |
| `ui` | This portal, built from the repository's Dockerfile | http://localhost:3410 |

Not in this stack: OAN Messaging (nothing is sent; the connector stays off), the people
sources (estimated people show "not available"), Master Data (areas come from the seed).
The statistics and usage numbers are sample values written by the seed.

## Start

Make plain clones (not git worktrees) of the three backend apps, then:

```bash
cd dev/local-stack
cat > .env <<EOF
CAMPAIGNS_DIR=/path/to/oan_campaigns
CONNECTOR_DIR=/path/to/oan_messaging_connector
AUTH_DIR=/path/to/oan_auth_service
EOF
docker compose up -d --build
```

The first start builds the bench (about ten minutes; `docker compose logs -f backend`
ends with "local setup done"). Then open http://localhost:3410 and pick a test user:
Campaign Manager (two of them, for maker and checker), Campaign Approver, Campaign Viewer
or System Manager.

Passwords are random, made on the first start, kept in the `local-secrets` volume and never
printed. Frappe's own setup log records the site-creation password; it stays in the bench
volume.

## Stop

`docker compose down` keeps the data; `docker compose down -v` removes it.
