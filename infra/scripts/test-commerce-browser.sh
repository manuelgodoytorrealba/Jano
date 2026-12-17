#!/usr/bin/env bash
# Local clone only. Keep the two disposable services separate from the development app.
set -euo pipefail
set +x
cd "$(dirname "$0")/../.."
[[ "$(docker context show)" == default && -z ${DOCKER_HOST:-} ]]
node -e 'require.resolve("playwright")'
docker exec infra-db-1 psql -U jano -d jano_commerce_qa -XAtc \
  "SELECT COUNT(*) FROM \"ResearchJob\" WHERE status='QUEUED'" | grep -qx 0
DATABASE_URL="$(docker exec infra-backend-1 node -e '
  const url = new URL(process.env.DATABASE_URL);
  if (process.env.NODE_ENV !== "development" || url.hostname !== "db" || url.pathname !== "/jano") process.exit(1);
  url.pathname = "/jano_commerce_qa";
  process.stdout.write(url.href);
')"
export DATABASE_URL
JWT_SECRET="$(openssl rand -hex 32)"
export JWT_SECRET
origin=http://localhost:4721
cleanup() {
  if [[ -n ${web:-} ]]; then docker stop "$web" >/dev/null; fi
  if [[ -n ${api:-} ]]; then docker stop "$api" >/dev/null; fi
}
api=""
web=""
trap cleanup EXIT
api=$(docker run --pull=never -d --rm --name jano-commerce-qa-api --network infra_default \
  -v infra_backend_uploads:/app/backend/api/uploads:ro -e DATABASE_URL -e JWT_SECRET \
  -e NODE_ENV=development -e JANO_REALM=development -e JANO_STRIPE=false -e MAIL_PROVIDER=console \
  -e FRONTEND_ORIGIN="$origin" -e APP_PUBLIC_URL="$origin" jano-commerce-qa-runtime)
unset DATABASE_URL JWT_SECRET
web=$(docker run --pull=never -d --rm --name jano-commerce-qa-web --network infra_default \
  -e SSR_API_ORIGIN=http://jano-commerce-qa-api:3000 -e APP_PUBLIC_URL="$origin" \
  -e PORT=4200 -p 127.0.0.1:4721:4200 infra-frontend)
curl -fs --retry 20 --retry-delay 1 --retry-all-errors "$origin/api/health/ready" >/dev/null
node scripts/commerce-browser.cjs
