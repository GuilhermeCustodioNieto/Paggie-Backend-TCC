#!/bin/sh
# Aplica as migrations pendentes (e seeds idempotentes) antes de subir a API.
# RUN_MIGRATIONS=false para pular (ex.: várias réplicas, migre por job).
set -e
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  npm run --silent migration:run:prod
  npm run --silent seed:prod
fi
exec node dist/main.js
