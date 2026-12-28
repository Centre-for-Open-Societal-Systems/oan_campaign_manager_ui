# Deploying the Campaign Manager portal

The portal runs next to the OAN Campaigns backend (`oan_campaigns`, release `campaigns`,
namespace `campaigns`) as its own release `campaigns-ui`: one Deployment of the Next.js server
(the repository's `Dockerfile`), a Service, and an APISIX route for its public host.

| Piece | Where |
|---|---|
| Image build and deploy | `Jenkinsfile`, `ci/deploy-helm.sh` (`develop` → dev, `staging` → staging) |
| UAT release | `main`: publishes the `-rc` chart, and `ci/package_chart.py release-uat` opens the version pull request in oan-helm; an operator runs oan-helm's `environments/ati/install/campaigns.sh` |
| Chart | `helm/oan-campaigns-ui` |
| Values per environment | `helm/environments/<env>/oan-campaigns-ui.yaml` |

## Before the first deploy

1. **Deploy the backend first** (its `docs/operations/deploy.md`). The portal calls it inside the
   cluster at `env.CAMPAIGNS_API_URL` (the backend's gunicorn Service) with the backend's site name
   (`env.CAMPAIGNS_SITE_NAME`).
2. **Fill in** every value marked "Fill in" in `helm/environments/<env>/oan-campaigns-ui.yaml`: the
   image repository, the backend site name, the portal's public origin and host, the registry
   IAM's address and cookie domain, the staff portal link. The chart refuses to render without
   the image, the public origin, the IAM and the site name.
3. **Secrets**: none. The portal keeps no token; it forwards each signed-in user's own IAM token.
4. **Keycloak and IAM**: the portal needs
   - a Keycloak client `oan-campaigns-ui` (the IAM application mnemonic) with the client roles
     `Campaign Manager`, `Campaign Approver`, `Campaign Viewer` and `System Manager`, granted to
     the staff who use the portal; a user without one gets the "no access" page;
   - the portal's host under the IAM's cookie domain, so the IAM's session cookies reach it;
   - **on the backend**, `oan_auth_service` told how to map that IAM application's roles to the
     same Frappe roles, so the backend accepts the forwarded token with the right roles. This is
     not configured by either chart yet; set it up with the platform team.
5. **Jenkins**: a multibranch pipeline with the credentials the `Jenkinsfile` header lists.

## UAT (ATI oan-cluster)

UAT runs release candidates, `<version>-rc.<build>`: the image and chart tested on staging, renamed by the
`main` build. Nothing is rebuilt.

1. Merge `staging` into `main` with a merge commit and no other change. Jenkins publishes the `-rc` chart to
   `repository/staging/` of oan-helm and opens a pull request there that sets
   `environments/ati/oan-campaigns-ui.chart` to it.
2. Merge that pull request. It approves the version; nothing is deployed yet.
3. From an up-to-date `main` of oan-helm, with `KUBECONFIG` set to the UAT cluster:
   `ONLY=campaigns-ui DRY=1 environments/ati/install/campaigns.sh`, then the same without `DRY=1`. It uses
   `helm/environments/uat/oan-campaigns-ui.yaml` of the released commit.

Before the first install, namespace `campaigns` needs Secret `ecr-creds` and the backend, and
`campaigns-oan.ati.gov.et` needs a DNS record and a route to APISIX in `ati-platform`.

Roll back with `helm rollback campaigns-ui <revision> -n campaigns`, then set the release file in oan-helm
back to that version.

## Known limits

- Gateway failure details on Home and the campaign statistics stay empty while the backend runs
  the shared copy of the connector, which does not yet keep `oan_failure_code` and
  `oan_provider_status` (see the backend's deploy guide).
- Amharic texts come from the translation sheet; a native speaker's review is still open.

## Checks after a deploy

- `GET https://<portal host>/api/health` answers `{"status":"ok","campaignsApi":"reachable"}`.
- Sign in as a Campaign Manager: Home lists the campaigns; as a user without a campaign role: the
  "no access" page.

Before deploying, the same chart and screens can be checked on one machine with
`dev/local-stack/` (backend bench, IAM stub, this portal).
