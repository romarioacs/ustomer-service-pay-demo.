#!/bin/zsh

set -euo pipefail

PROJECT_DIR="/Users/romarioacs/Documents/New project"

cd "$PROJECT_DIR"

# Libera el puerto 3000 si ya había un servidor previo.
if lsof -ti tcp:3000 >/dev/null 2>&1; then
  lsof -ti tcp:3000 | xargs kill -9 >/dev/null 2>&1 || true
fi

IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "TU_IP_LOCAL")"

echo ""
echo "Iniciando Customer Service Pay..."
echo "En este Mac:        http://localhost:3000/login"
echo "En otra PC (misma red): http://$IP:3000/login"
echo ""
echo "Deja esta terminal abierta mientras uses la demo."
echo ""

exec corepack pnpm dev:lan
