#!/usr/bin/env bash
# No secrets in arguments or SSH output. Only the operator's five values and safety flags enter stdin.
set +x
set -euo pipefail
cd "$(dirname "$0")/../.."

audit() {
  local file="$1"
  shift
  [[ -f "$file" && ! -L "$file" && "$(stat -c '%u:%a:%h' "$file")" = "$(id -u):600:1" ]]
  git check-ignore -q "$file"
  if git ls-files --error-unmatch "$file" >/dev/null 2>&1; then return 2; fi
  if [[ "$file" == infra/.env.production ]]; then
    [[ -z "${DOCKER_HOST:-}" && "$(docker context show)" == default ]]
    docker exec infra-backend-1 node -e '
      const e = process.env;
      if (e.JANO_REALM !== "production" || e.NODE_ENV !== "production" ||
          e.JANO_CHECKOUT === "true" || e.JANO_LIVE_AUTHORIZED === "true") process.exit(2)'
  fi
  grep -E '^(STRIPE_(SECRET_KEY|WEBHOOK_SECRET|PORTAL_CONFIG|EDITION_PRICE|MEMBERSHIP_PRICE)|JANO_(REALM|STRIPE_TAX|CHECKOUT|LIVE_AUTHORIZED|TEST_CHECKOUT)|APP_PUBLIC_URL)=' "$file" | "$@"
}

case "${1:-}" in
  sandbox)
    export TS_NODE_PROJECT=backend/api/tsconfig.json
    audit infra/.env node -r ts-node/register backend/api/scripts/stripe-audit.ts sandbox
    ;;
  production)
    audit infra/.env.production docker exec -i infra-backend-1 node dist/scripts/stripe-audit.js production
    ;;
  remote)
    # Before release, send only the checker. The SDK and credentials stay on the production host.
    checker=$(node_modules/.bin/esbuild backend/api/scripts/stripe-audit.ts --platform=node \
      --format=cjs --target=node22 --bundle --external:stripe --define:require.main=module --minify)
    {
      printf '%s\n' 'set +x; set -euo pipefail; cd /srv/apps/jano'
      declare -f audit
      printf 'audit infra/.env.production docker exec -i infra-backend-1 node -e %q audit production\n' "$checker"
    } | zsh -ic 'server "bash -s"'
    ;;
  *) echo 'Usage: bash infra/scripts/stripe-audit.sh remote|production|sandbox' >&2; exit 2 ;;
esac
