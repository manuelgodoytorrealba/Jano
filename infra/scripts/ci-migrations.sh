#!/usr/bin/env bash
# The August editorial migrations need existing records. Recreate that
# baseline only in the empty, ephemeral PostgreSQL service used by Actions.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${DATABASE_URL:-}" == 'postgresql://jano:jano@localhost:5432/jano?schema=public' ]]
cd "$(dirname "$0")/../../backend/api"
baseline=$(mktemp -d .ci-migrations.XXXXXXXX)
trap 'rm -rf -- "$baseline"' EXIT
mkdir -p "$baseline/prisma/migrations"
cp prisma.config.ts "$baseline/"
cp prisma/schema.prisma "$baseline/prisma/"
cp prisma/migrations/migration_lock.toml "$baseline/prisma/migrations/"
for dir in prisma/migrations/*/; do
  [[ "$dir" < prisma/migrations/20260830234500 ]] || break
  cp -R "$dir" "$baseline/prisma/migrations/"
done
npm exec -- prisma migrate deploy --config "$baseline/prisma.config.ts"
npm exec -- prisma db execute --stdin <<'SQL'
INSERT INTO "Entity" (id, type, title, slug, "updatedAt") VALUES
  ('ci-mannerism', 'MOVEMENT', 'Manierismo', 'manierismo', NOW()),
  ('ci-modern', 'PERIOD', 'Edad Moderna', 'edad-moderna', NOW()),
  ('ci-sunflowers', 'ARTWORK', 'Semillas de girasol', 'semillas-de-girasol', NOW()),
  ('ci-orgaz', 'ARTWORK', 'El entierro del conde de Orgaz', 'entierro-del-conde-de-orgaz', NOW());
INSERT INTO "EntityTranslation" (id, "entityId", locale, title, "updatedAt") VALUES
  ('ci-man-es', 'ci-mannerism', 'es', 'Manierismo', NOW()),
  ('ci-man-en', 'ci-mannerism', 'en', 'Mannerism', NOW()),
  ('ci-orgaz-es', 'ci-orgaz', 'es', 'El entierro del conde de Orgaz', NOW()),
  ('ci-orgaz-en', 'ci-orgaz', 'en', 'The Burial of the Count of Orgaz', NOW());
INSERT INTO "RelationType" (id, key, label, "updatedAt")
VALUES ('ci-period', 'BELONGS_TO_PERIOD', 'Pertenece al periodo', NOW())
ON CONFLICT (key) DO NOTHING;
SQL
npm run prisma:deploy
