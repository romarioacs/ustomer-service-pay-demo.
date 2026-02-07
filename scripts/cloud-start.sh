#!/bin/sh

set -eu

DB_FILE="${DB_FILE:-/tmp/prosegurpay-demo.db}"
PORT="${PORT:-3000}"

if [ -z "${DATABASE_URL:-}" ]; then
  export DATABASE_URL="file:${DB_FILE}"
fi

mkdir -p "$(dirname "$DB_FILE")"

if [ ! -f "$DB_FILE" ]; then
  echo "Inicializando base demo en ${DB_FILE}..."
  DB_FILE="$DB_FILE" DATABASE_URL="$DATABASE_URL" npm run db:init
  DB_FILE="$DB_FILE" DATABASE_URL="$DATABASE_URL" npm run db:seed
else
  echo "Base demo existente detectada en ${DB_FILE}."
fi

exec npm run start -- --hostname 0.0.0.0 --port "$PORT"
